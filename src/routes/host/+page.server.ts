import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireCoach } from '$lib/server/auth/guards';
import { getDb } from '$lib/server/db/client';
import type { HostAccessPreset } from '$lib/types/db';
import {
	HostLaunchError,
	launchHostedClassroom,
	loadHostLaunchpadData
} from '$lib/server/host/service';

export const load: PageServerLoad = async ({ locals, platform, url }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const coach = requireCoach(locals);
	const db = getDb(platform);
	const preselectId = url.searchParams.get('classroom');
	return loadHostLaunchpadData(db, coach, preselectId);
};

export const actions: Actions = {
	host: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const coach = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();

		const classroomIdRaw = String(formData.get('classroomId') ?? '').trim();
		const title = String(formData.get('title') ?? '');
		const description = String(formData.get('description') ?? '');
		const visibilityRaw = String(formData.get('visibility') ?? 'invite_only');
		const joinCode = String(formData.get('joinCode') ?? '');
		const presetRaw = String(formData.get('accessPreset') ?? 'standard');
		const accessPreset: HostAccessPreset | 'keep' =
			presetRaw === 'lock_all' ||
			presetRaw === 'standard' ||
			presetRaw === 'unlock_all' ||
			presetRaw === 'keep'
				? presetRaw
				: 'standard';
		const inviteStudentIds = formData
			.getAll('inviteStudentIds')
			.map((v) => String(v))
			.filter(Boolean);

		try {
			const result = await launchHostedClassroom(db, coach, {
				classroomId: classroomIdRaw || null,
				title,
				description,
				visibility: visibilityRaw === 'public' ? 'public' : 'invite_only',
				joinCode,
				inviteStudentIds,
				accessPreset
			});
			throw redirect(303, `/rooms/${result.joinCode}`);
		} catch (err) {
			if (err instanceof HostLaunchError) {
				return fail(err.status, { error: err.message });
			}
			throw err;
		}
	}
};
