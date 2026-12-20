import { describe, expect, it } from 'vitest';
import { clampBoardSize, DEFAULT_BOARD_SIZE, MAX_BOARD_SIZE, MIN_BOARD_SIZE } from '$lib/types/db';
import { filterVisibleTourSteps, getTourStepsForPath } from './steps';

describe('clampBoardSize', () => {
	it('returns default board size for invalid or missing values', () => {
		expect(clampBoardSize(undefined)).toBe(DEFAULT_BOARD_SIZE);
		expect(clampBoardSize(null)).toBe(DEFAULT_BOARD_SIZE);
		expect(clampBoardSize(Number.NaN)).toBe(DEFAULT_BOARD_SIZE);
		expect(clampBoardSize('520')).toBe(DEFAULT_BOARD_SIZE);
	});

	it('clamps below minimum and above maximum', () => {
		expect(clampBoardSize(200)).toBe(MIN_BOARD_SIZE);
		expect(clampBoardSize(900)).toBe(MAX_BOARD_SIZE);
	});

	it('rounds valid decimals and preserves in-range integers', () => {
		expect(clampBoardSize(480)).toBe(480);
		expect(clampBoardSize(544.6)).toBe(545);
	});
});

describe('getTourStepsForPath', () => {
	it('returns route-aware steps for primary workspaces', () => {
		expect(getTourStepsForPath('/dashboard').length).toBeGreaterThan(0);
		expect(getTourStepsForPath('/analysis').length).toBeGreaterThan(0);
		expect(getTourStepsForPath('/rooms/CASTLE').length).toBeGreaterThan(0);
		expect(getTourStepsForPath('/prep/chap_123').length).toBeGreaterThan(0);
		expect(getTourStepsForPath('/friends').length).toBeGreaterThan(0);
		expect(getTourStepsForPath('/homework').length).toBeGreaterThan(0);
	});

	it('returns empty list for unconfigured routes', () => {
		expect(getTourStepsForPath('/')).toEqual([]);
		expect(getTourStepsForPath('/unknown-page')).toEqual([]);
	});
});

describe('filterVisibleTourSteps', () => {
	it('keeps only visible steps in original order', () => {
		const steps = getTourStepsForPath('/analysis');
		const filtered = filterVisibleTourSteps(
			steps,
			(selector) => selector !== '[data-tour="board-resize"]'
		);
		expect(filtered.some((s) => s.selector === '[data-tour="board-resize"]')).toBe(false);
		expect(filtered.length).toBe(steps.length - 1);
		expect(filtered[0]?.id).toBe(steps[0]?.id);
	});
});
