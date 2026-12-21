// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
	authenticateUser,
	createCoachAccount,
	createStudentAccount
} from '$lib/server/auth/provisioning';
import { getStudentHomework } from '$lib/server/dashboard/queries';
import {
	assignLibraryToStudents,
	createDirectAssignments,
	createLibraryItem,
	deleteAssignment,
	deleteLibraryItem,
	loadHomeworkWorkspace,
	reorderAssignment,
	setAssignmentActive,
	toggleStudentCompletion,
	updateAssignment,
	updateLibraryItem
} from '$lib/server/homework/service';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestDb(): { db: D1Database; sqlite: DatabaseSync } {
	const sqlite = new DatabaseSync(':memory:');
	sqlite.exec('PRAGMA foreign_keys = ON;');
	sqlite.exec(MIGRATION_0001);
	sqlite.exec(MIGRATION_0002);
	sqlite.exec(MIGRATION_0003);
	sqlite.exec(MIGRATION_0004);
	sqlite.exec(MIGRATION_0005);
	sqlite.exec(MIGRATION_0008);
	sqlite.exec(SEED_SQL);

	const db = {
		prepare(sql: string) {
			return {
				bind(...params: SQLInputValue[]) {
					return {
						first: async <T>() => (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
						all: async <T>() => ({ results: sqlite.prepare(sql).all(...params) as T[] }),
						run: async () => sqlite.prepare(sql).run(...params)
					};
				}
			};
		}
	} as unknown as D1Database;

	return { db, sqlite };
}

describe('Milestone 3.4: Multi-Coach Homework Library & Assignments', () => {
	it('blocks unsafe URL schemes and accepts https and internal relative paths', async () => {
		const { db } = createTestDb();
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;

		await expect(
			createLibraryItem(db, coach, { title: 'XSS Test', url: 'javascript:alert(1)' })
		).rejects.toMatchObject({ status: 400 });

		await expect(
			createLibraryItem(db, coach, { title: 'Proto Relative', url: '//evil.com/phish' })
		).rejects.toMatchObject({ status: 400 });

		const item1 = await createLibraryItem(db, coach, {
			title: 'Lucena Study',
			url: 'https://lichess.org/study/abc12345',
			notes: 'Rook endgames'
		});
		expect(item1.sourceType).toBe('lichess_study');

		await updateLibraryItem(db, coach, item1.id, {
			title: 'Updated Internal Study',
			url: '/analysis?study=study_1',
			notes: 'Internal'
		});
		const ws = await loadHomeworkWorkspace(db, coach);
		expect(ws.library.find((l) => l.id === item1.id)?.title).toBe('Updated Internal Study');

		await deleteLibraryItem(db, coach, item1.id);
		const wsAfter = await loadHomeworkWorkspace(db, coach);
		expect(wsAfter.library.find((l) => l.id === item1.id)).toBeUndefined();
	});

	it('supports >4 active items across 2 coaches, Dashboard top-4 preview, and completion toggle', async () => {
		const { db, sqlite } = createTestDb();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachA = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_elena',
			displayName: 'Coach Elena',
			password: 'coach-password-123'
		});
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Clear seeded homework for clean count of 6
		sqlite.prepare(`DELETE FROM homework_assignments WHERE student_id = ?`).run(student.id);

		// Link coachB -> student_alex
		sqlite
			.prepare(
				`INSERT INTO coach_students (coach_id, student_id, allow_password_reset, created_at)
				 VALUES (?, ?, 0, '2026-12-20T00:00:00.000Z')`
			)
			.run(coachB.id, student.id);

		// Assign 4 from Coach A + 2 from Coach B = 6 active items
		for (let i = 1; i <= 4; i += 1) {
			await createDirectAssignments(db, coachA, [student.id], {
				title: `Coach A Drill ${i}`,
				url: `https://lichess.org/study/a${i}`
			});
		}
		const libB = await createLibraryItem(db, coachB, {
			title: 'Coach B Endgame',
			url: 'https://youtu.be/endgame1'
		});
		await assignLibraryToStudents(db, coachB, libB.id, [student.id]);
		await createDirectAssignments(db, coachB, [student.id], {
			title: 'Coach B Tactics',
			url: '/analysis'
		});

		const dashPreview = await getStudentHomework(db, student.id);
		expect(dashPreview.items).toHaveLength(4);
		expect(dashPreview.totalActiveCount).toBe(6);

		const studentWs = await loadHomeworkWorkspace(db, student);
		expect(studentWs.studentAssignments).toHaveLength(6);
		expect(
			studentWs.studentAssignments.filter((a) => a.coachDisplayName === 'Coach Elena')
		).toHaveLength(2);

		// Student toggles completion on item 0
		const firstId = studentWs.studentAssignments[0].id;
		await toggleStudentCompletion(db, student, firstId, true);
		const afterComplete = await loadHomeworkWorkspace(db, student);
		expect(afterComplete.studentAssignments.find((a) => a.id === firstId)?.completedAt).toBeTruthy();

		// Other users cannot toggle student_alex's homework
		await expect(toggleStudentCompletion(db, coachB, firstId, false)).rejects.toMatchObject({
			status: 403
		});
	});

	it('enforces multi-coach isolation on assignments and library, and supports bulk assign + reorder', async () => {
		const { db } = createTestDb();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachA = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_bob',
			displayName: 'Coach Bob',
			password: 'coach-password-123'
		});
		const student1 = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const student2 = await createStudentAccount(db, coachA, {
			username: 'student_maya',
			displayName: 'Maya Lin',
			password: 'student-password-123'
		});

		const libA = await createLibraryItem(db, coachA, {
			title: 'Shared Fork Drill',
			url: 'https://lichess.org/study/forks'
		});

		// Bulk assign to 2 linked students
		const assignedCount = await assignLibraryToStudents(db, coachA, libA.id, [
			student1.id,
			student2.id
		]);
		expect(assignedCount).toBe(2);

		// Coach B cannot assign to unlinked student1 or mutate Coach A's library/assignments
		await expect(
			createDirectAssignments(db, coachB, [student1.id], {
				title: 'Unauthorized',
				url: 'https://lichess.org'
			})
		).rejects.toMatchObject({ status: 403 });

		await expect(
			assignLibraryToStudents(db, coachB, libA.id, [student1.id])
		).rejects.toMatchObject({ status: 403 });

		const wsA = await loadHomeworkWorkspace(db, coachA);
		const s1Items = wsA.coachAssignments.filter((a) => a.studentId === student1.id);
		expect(s1Items.length).toBeGreaterThanOrEqual(2);
		const lastItem = s1Items[s1Items.length - 1];

		await expect(
			updateAssignment(db, coachB, lastItem.id, { title: 'Hijack', url: 'https://lichess.org' })
		).rejects.toMatchObject({ status: 403 });
		await expect(deleteAssignment(db, coachB, lastItem.id)).rejects.toMatchObject({ status: 403 });

		// Coach A can reorder, archive, and delete own assignment
		await reorderAssignment(db, coachA, lastItem.id, 'up');
		await setAssignmentActive(db, coachA, lastItem.id, false);
		await deleteAssignment(db, coachA, lastItem.id);
	});
});
