import { describe, expect, it } from 'vitest';
import { playMoveOnTree, selectNode, stepToEnd } from '$lib/chess/moveTree';
import { DEMO_DASHBOARD_PROFILES } from '$lib/demo/demoDashboardData';
import {
	DEMO_PARTICIPANTS,
	applyOperaFinishIfMatched,
	computeDemoPermissions,
	createInitialDemoChapters,
	createInitialDemoSettings,
	projectDemoTreeForView
} from '$lib/demo/demoLesson';
import { applySecurityHeaders } from '../../hooks.server';
import { resolveAuthSecret } from '$lib/server/auth/guest';

describe('demoLesson sandbox domain', () => {
	it('builds Opera Game (1858) starting at 7. Qb3 with [%cal] arrows and Wrong-Bishop Fortress chapter', () => {
		expect(DEMO_PARTICIPANTS.map((p) => p.displayName)).toEqual([
			'Coach Emily',
			'Adi',
			'Guest Knight 67'
		]);

		const chapters = createInitialDemoChapters();
		expect(chapters.length).toBe(2);
		expect(chapters[0].title).toContain('Opera Game');
		expect(chapters[0].moveTree.headers?.white).toBe('Paul Morphy');
		expect(chapters[0].moveTree.headers?.event).toBe('Paris Opera House');
		expect(JSON.stringify(chapters[0].moveTree.headers)).not.toContain('Backup Blunderville PGNs');
		expect(Object.keys(chapters[0].moveTree.nodes).length).toBeGreaterThan(20);
		expect(chapters[0].coachNotes.length).toBeGreaterThan(10);

		const initialNode = chapters[0].moveTree.nodes[chapters[0].coachCursorNodeId];
		expect(initialNode?.san).toBe('Qb3');
		expect(initialNode?.commentLabel).toBe('Double Attack');
		expect(initialNode?.annotations?.arrows).toEqual([
			{ from: 'b3', to: 'b7', color: 'red' },
			{ from: 'b3', to: 'f7', color: 'red' }
		]);

		const nodes = Object.values(chapters[0].moveTree.nodes);
		expect(nodes.some((n) => n.san === 'Bg4' && n.commentLabel === 'First Mistake')).toBe(true);
		expect(nodes.some((n) => n.san === 'Nxe5' && n.evalGlyph === '±')).toBe(true);
		expect(nodes.some((n) => n.san === 'Nbd7' && n.evalGlyph === '⩱')).toBe(true);
		expect(nodes.some((n) => n.commentLabel === 'Full Mobilization')).toBe(false);

		const endTree = stepToEnd(chapters[0].moveTree);
		const endNode = endTree.nodes[endTree.activeNodeId];
		expect(endNode?.san).toBe('Nxd7');
		expect(endNode?.commentLabel).toBe('White to Move and Win');
		expect(endNode?.comment).toContain('brilliancy');
		expect(endNode?.comment).not.toContain('queen sacrifice');
		expect(chapters[0].settings.allowOpeningsDb).toBe(true);
		expect(chapters[0].settings.allowStudentFreeEdit).toBe(false);

		const playedQb8 = playMoveOnTree(selectNode(chapters[0].moveTree, endNode.id), 'b3', 'b8');
		expect(playedQb8).not.toBeNull();
		const finished = applyOperaFinishIfMatched(playedQb8!.tree, playedQb8!.node.id);
		expect(finished.tree.nodes[playedQb8!.node.id]?.glyph).toBe('!!');
		expect(finished.tree.nodes[playedQb8!.node.id]?.commentLabel).toBeUndefined();
		expect(finished.tree.nodes[finished.activeNodeId]?.san).toBe('Nxb8');

		const mate = playMoveOnTree(selectNode(finished.tree, finished.activeNodeId), 'd1', 'd8');
		expect(mate?.node.san).toBe('Rd8#');

		expect(chapters[1].title).toContain('Wrong-Bishop');
		expect(chapters[1].startingFen).toBe('7k/8/8/8/8/8/7P/5B1K w - - 0 1');
		expect(chapters[1].moveTree.nodes[chapters[1].moveTree.rootId]?.commentLabel).toBe(
			'Wrong-Bishop Fortress'
		);
		expect(chapters[1].settings.allowOpeningsDb).toBe(false);
		expect(chapters[1].settings.allowStudentFreeEdit).toBe(true);

		const ch2Student = computeDemoPermissions('student', chapters[1].settings, false);
		expect(ch2Student.canFreeEdit).toBe(true);
		expect(ch2Student.canUseOpeningsDb).toBe(false);

		const ch2Frozen = computeDemoPermissions('student', chapters[1].settings, true);
		expect(ch2Frozen.frozen).toBe(true);
		expect(ch2Frozen.canMove).toBe(false);
		expect(ch2Frozen.canFreeEdit).toBe(false);
		expect(ch2Frozen.canAnnotate).toBe(false);
	});

	it('provides Coach Emily and Student Adi demo dashboard fixtures', () => {
		expect(DEMO_DASHBOARD_PROFILES.emily.user.displayName).toBe('Coach Emily');
		expect(DEMO_DASHBOARD_PROFILES.emily.workspaceSnapshot.ratingHighlight?.rating).toBe(2480);
		expect(DEMO_DASHBOARD_PROFILES.emily.workspaceSnapshot.ratingHighlight?.platform).toBe('Lichess');
		expect(DEMO_DASHBOARD_PROFILES.emily.user.cachedElo).toBe(2240);
		expect(DEMO_DASHBOARD_PROFILES.emily.streak.currentStreak).toBe(64);
		expect(DEMO_DASHBOARD_PROFILES.emily.streak.streakFreezes).toBe(3);
		expect(DEMO_DASHBOARD_PROFILES.adi.user.displayName).toBe('Adi');
		expect(DEMO_DASHBOARD_PROFILES.adi.streak.currentStreak).toBe(14);
		expect(DEMO_DASHBOARD_PROFILES.adi.freezeNote).toContain('Freeze used yesterday');
	});

	it('enforces Coach vs Student permissions including globalFreeze and tool toggles', () => {
		const settings = createInitialDemoSettings();
		const coachPerms = computeDemoPermissions('coach', settings, true);
		expect(coachPerms.canMove).toBe(true);
		expect(coachPerms.canUseEngine).toBe(true);
		expect(coachPerms.moveVisibility).toBe('full');

		const studentPerms = computeDemoPermissions('student', settings, false);
		expect(studentPerms.canMove).toBe(true);
		expect(studentPerms.canUseEngine).toBe(false);
		expect(studentPerms.moveVisibility).toBe('played_only');

		const frozenPerms = computeDemoPermissions('student', settings, true);
		expect(frozenPerms.frozen).toBe(true);
		expect(frozenPerms.canMove).toBe(false);
		expect(frozenPerms.canAnnotate).toBe(false);
		expect(frozenPerms.canChat).toBe(false);
	});

	it('prunes unplayed future moves under played_only and hides all moves under hidden', () => {
		const [italian, fortress] = createInitialDemoChapters();
		const fullCount = Object.keys(italian.moveTree.nodes).length;

		const playedOnly = projectDemoTreeForView(italian, 'student', 'played_only');
		const playedCount = Object.keys(playedOnly.nodes).length;
		expect(playedCount).toBeLessThan(fullCount);
		expect(playedOnly.nodes[italian.coachCursorNodeId]?.childrenIds).toEqual([]);

		const hiddenTree = projectDemoTreeForView(fortress, 'student', 'hidden');
		expect(Object.keys(hiddenTree.nodes).length).toBe(1);
		expect(hiddenTree.rootId).toBe(fortress.moveTree.rootId);
		expect(hiddenTree.nodes[hiddenTree.rootId]?.commentLabel).toBe('Wrong-Bishop Fortress');

		const coachTree = projectDemoTreeForView(italian, 'coach', 'hidden');
		expect(Object.keys(coachTree.nodes).length).toBe(fullCount);
	});
});

describe('applySecurityHeaders & resolveAuthSecret', () => {
	it('attaches security and optional no-store headers on standard responses', () => {
		const base = new Response('ok', { status: 200 });
		const secured = applySecurityHeaders(base, true);
		expect(secured.headers.get('X-Content-Type-Options')).toBe('nosniff');
		expect(secured.headers.get('X-Frame-Options')).toBe('DENY');
		expect(secured.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
		expect(secured.headers.get('Cache-Control')).toBe('private, no-store, must-revalidate');
		expect(secured.headers.get('Vary')).toContain('Cookie');
	});

	it('preserves status 101 WebSocket upgrade responses untouched by reference', () => {
		const upgrade = { status: 101 } as unknown as Response;
		expect(applySecurityHeaders(upgrade, true)).toBe(upgrade);
	});

	it('accepts AUTH_SECRET or GUEST_SIGNING_SECRET and fails closed in non-dev when missing', () => {
		const withAuth = {
			env: { AUTH_SECRET: '0123456789abcdef' }
		} as unknown as App.Platform;
		const withGuest = {
			env: { GUEST_SIGNING_SECRET: 'fedcba9876543210' }
		} as unknown as App.Platform;
		const tooShort = {
			env: { AUTH_SECRET: 'short' }
		} as unknown as App.Platform;

		expect(resolveAuthSecret(withAuth, false)).toBe('0123456789abcdef');
		expect(resolveAuthSecret(withGuest, false)).toBe('fedcba9876543210');
		expect(() => resolveAuthSecret(tooShort, false)).toThrow();
		expect(() => resolveAuthSecret(undefined, false)).toThrow();
		expect(resolveAuthSecret(undefined, true)).toBeTruthy();
	});
});
