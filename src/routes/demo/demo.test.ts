import { describe, expect, it } from 'vitest';
import {
	DEMO_PARTICIPANTS,
	computeDemoPermissions,
	createInitialDemoChapters,
	createInitialDemoSettings,
	projectDemoTreeForView
} from '$lib/demo/demoLesson';
import { applySecurityHeaders } from '../../hooks.server';
import { resolveAuthSecret } from '$lib/server/auth/guest';

describe('demoLesson sandbox domain', () => {
	it('builds Opera Game (1858) and Wrong-Bishop Fortress chapters with named participants', () => {
		expect(DEMO_PARTICIPANTS.map((p) => p.displayName)).toEqual([
			'Coach Emily',
			'Adi',
			'Guest Knight 67'
		]);

		const chapters = createInitialDemoChapters();
		expect(chapters.length).toBe(2);
		expect(chapters[0].title).toContain('Opera Game');
		expect(chapters[0].moveTree.headers?.white).toBe('Paul Morphy');
		expect(Object.keys(chapters[0].moveTree.nodes).length).toBeGreaterThan(20);
		expect(chapters[0].coachNotes.length).toBeGreaterThan(10);
		expect(chapters[1].title).toContain('Wrong-Bishop');
		expect(chapters[1].startingFen).toBe('8/6k1/7K/7P/8/7B/8/8 w - - 0 1');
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
		expect(hiddenTree.nodes[hiddenTree.rootId]?.annotations?.arrows.length).toBeGreaterThan(0);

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
