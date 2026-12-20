import type { ChessTempoRatings, UserRoles } from '$lib/types/db';

export type TimeControlKey = 'rapid' | 'blitz' | 'bullet' | 'puzzle';

export interface ExternalRatingStat {
	control: TimeControlKey;
	label: string;
	rating: number;
	best?: number;
	games?: number;
	wins?: number;
	losses?: number;
	draws?: number;
	provisional?: boolean;
}

export interface RatingHistoryPoint {
	date: string;
	rating: number;
}

export interface RatingSeries {
	platform: 'lichess' | 'chesscom';
	control: TimeControlKey;
	label: string;
	points: RatingHistoryPoint[];
}

export interface PlatformTelemetry {
	platform: 'lichess' | 'chesscom';
	handle: string;
	status: 'ok' | 'not_found' | 'rate_limited' | 'unavailable';
	ratings: ExternalRatingStat[];
	series: RatingSeries[];
	fetchedAt: string;
	error?: string;
}

export interface ExternalRatingsSnapshot {
	lichess: PlatformTelemetry | null;
	chesscom: PlatformTelemetry | null;
	peakElo: number | null;
}

export interface ConnectedCoachConsent {
	coachId: string;
	coachUsername: string;
	coachDisplayName: string;
	allowPasswordReset: boolean;
	createdAt: string;
}

export interface PublicProfileBundle {
	id: string;
	username: string;
	displayName: string;
	roles: UserRoles;
	bio: string | null;
	chesscomUsername: string | null;
	lichessUsername: string | null;
	chesstempoUsername: string | null;
	chesstempoRatings: ChessTempoRatings;
	selfReportedElo: number | null;
	cachedElo: number | null;
	telemetry: ExternalRatingsSnapshot;
	createdAt: string;
}

export function buildOpeningTreeUrl(platform: 'lichess' | 'chesscom', handle: string): string {
	return `https://www.openingtree.com/?source=${platform}&player=${encodeURIComponent(handle)}`;
}

export function buildPlatformProfileUrl(platform: 'lichess' | 'chesscom', handle: string): string {
	return platform === 'lichess'
		? `https://lichess.org/@/${encodeURIComponent(handle)}`
		: `https://www.chess.com/member/${encodeURIComponent(handle)}`;
}

export function buildChessTempoProfileUrl(handle: string): string {
	return `https://chesstempo.com/stats/${encodeURIComponent(handle)}`;
}
