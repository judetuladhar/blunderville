import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	assignLibraryToStudents,
	createDirectAssignments,
	createLibraryItem,
	deleteAssignment,
	deleteLibraryItem,
	HomeworkServiceError,
	loadHomeworkWorkspace,
	reorderAssignment,
	setAssignmentActive,
	toggleStudentCompletion,
	updateAssignment,
	updateLibraryItem
} from '$lib/server/homework/service';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const db = getDb(platform);
	const workspace = await loadHomeworkWorkspace(db, locals.user);
	return {
		user: locals.user,
		workspace
	};
};

export const actions: Actions = {
	createLibraryItem: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		try {
			await createLibraryItem(db, locals.user, {
				title: String(fd.get('title') ?? ''),
				url: String(fd.get('url') ?? ''),
				notes: String(fd.get('notes') ?? '')
			});
			return { libraryMessage: 'Added to homework library.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { libraryError: err.message });
			throw err;
		}
	},

	updateLibraryItem: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		try {
			await updateLibraryItem(db, locals.user, String(fd.get('itemId') ?? '').trim(), {
				title: String(fd.get('title') ?? ''),
				url: String(fd.get('url') ?? ''),
				notes: String(fd.get('notes') ?? '')
			});
			return { libraryMessage: 'Library item updated.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { libraryError: err.message });
			throw err;
		}
	},

	deleteLibraryItem: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		try {
			await deleteLibraryItem(db, locals.user, String(fd.get('itemId') ?? '').trim());
			return { libraryMessage: 'Library item deleted.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { libraryError: err.message });
			throw err;
		}
	},

	assignLibraryItem: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const studentIds = fd.getAll('studentIds').map((v) => String(v));
		try {
			const count = await assignLibraryToStudents(
				db,
				locals.user,
				String(fd.get('libraryItemId') ?? '').trim(),
				studentIds
			);
			return { libraryMessage: `Assigned to ${count} student(s).` };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { libraryError: err.message });
			throw err;
		}
	},

	createDirectAssignment: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const studentIds = fd.getAll('studentIds').map((v) => String(v));
		try {
			const count = await createDirectAssignments(db, locals.user, studentIds, {
				title: String(fd.get('title') ?? ''),
				url: String(fd.get('url') ?? ''),
				notes: String(fd.get('notes') ?? '')
			});
			return { assignMessage: `Assigned to ${count} student(s).` };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { assignError: err.message });
			throw err;
		}
	},

	updateAssignment: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		try {
			await updateAssignment(db, locals.user, String(fd.get('assignmentId') ?? '').trim(), {
				title: String(fd.get('title') ?? ''),
				url: String(fd.get('url') ?? ''),
				notes: String(fd.get('notes') ?? '')
			});
			return { assignMessage: 'Assignment updated.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { assignError: err.message });
			throw err;
		}
	},

	reorderAssignment: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const dir = String(fd.get('direction') ?? 'up') === 'down' ? 'down' : 'up';
		try {
			await reorderAssignment(db, locals.user, String(fd.get('assignmentId') ?? '').trim(), dir);
			return { assignMessage: 'Order updated.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { assignError: err.message });
			throw err;
		}
	},

	toggleAssignmentActive: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const isActive = String(fd.get('isActive') ?? '1') === '1';
		try {
			await setAssignmentActive(
				db,
				locals.user,
				String(fd.get('assignmentId') ?? '').trim(),
				isActive
			);
			return { assignMessage: isActive ? 'Assignment activated.' : 'Assignment archived.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { assignError: err.message });
			throw err;
		}
	},

	deleteAssignment: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		try {
			await deleteAssignment(db, locals.user, String(fd.get('assignmentId') ?? '').trim());
			return { assignMessage: 'Assignment deleted.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { assignError: err.message });
			throw err;
		}
	},

	toggleCompletion: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const completed = String(fd.get('completed') ?? '1') === '1';
		try {
			await toggleStudentCompletion(
				db,
				locals.user,
				String(fd.get('assignmentId') ?? '').trim(),
				completed
			);
			return { studentMessage: completed ? 'Marked complete.' : 'Reopened assignment.' };
		} catch (err) {
			if (err instanceof HomeworkServiceError) return fail(err.status, { studentError: err.message });
			throw err;
		}
	}
};
