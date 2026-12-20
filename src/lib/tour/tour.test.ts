import { describe, expect, it } from 'vitest';
import { splitFigurineTokens } from '$lib/chess/notation';
import {
	clampBoardSize,
	DEFAULT_BOARD_SIZE,
	isValidHexColor,
	MAX_BOARD_SIZE,
	MIN_BOARD_SIZE
} from '$lib/types/db';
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

describe('isValidHexColor & splitFigurineTokens', () => {
	it('validates 6-digit hex colors strictly', () => {
		expect(isValidHexColor('#f0d9b5')).toBe(true);
		expect(isValidHexColor('#5B2C83')).toBe(true);
		expect(isValidHexColor('#fff')).toBe(false);
		expect(isValidHexColor('red')).toBe(false);
		expect(isValidHexColor('')).toBe(false);
	});

	it('splits figurine symbols from SAN coordinate text', () => {
		expect(splitFigurineTokens('♘f3')).toEqual([
			{ text: '♘', isFigurine: true },
			{ text: 'f3', isFigurine: false }
		]);
		expect(splitFigurineTokens('1. ♘f3 e8=♕+')).toEqual([
			{ text: '1. ', isFigurine: false },
			{ text: '♘', isFigurine: true },
			{ text: 'f3 e8=', isFigurine: false },
			{ text: '♕', isFigurine: true },
			{ text: '+', isFigurine: false }
		]);
	});
});
