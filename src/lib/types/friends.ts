import type { ConnectionRequestKind } from './db';

export type ConnectionGroupFilter = 'all' | 'friends' | 'coaches' | 'students';

export interface ConnectionDirectoryEntry {
	id: string;
	username: string;
	displayName: string;
	elo: number | null;
	isCoach: boolean;
	isStudent: boolean;
	isFriend: boolean;
	isMyCoach: boolean;
	isMyStudent: boolean;
	online: boolean;
	lastSeenAt: string | null;
}

export interface IncomingConnectionRequest {
	id: string;
	requesterId: string;
	requesterUsername: string;
	requesterDisplayName: string;
	kind: ConnectionRequestKind;
	createdAt: string;
}

export interface OutgoingConnectionRequest {
	id: string;
	targetId: string;
	targetUsername: string;
	targetDisplayName: string;
	kind: ConnectionRequestKind;
	createdAt: string;
}

export interface LiveCoachRoomOption {
	id: string;
	title: string;
	joinCode: string;
}

export interface FriendsDirectoryPayload {
	entries: ConnectionDirectoryEntry[];
	incomingRequests: IncomingConnectionRequest[];
	outgoingRequests: OutgoingConnectionRequest[];
	liveRooms: LiveCoachRoomOption[];
	onlineCount: number;
	friendCount: number;
}

export interface FriendsFilterState {
	query: string;
	group: ConnectionGroupFilter;
	onlineOnly: boolean;
	minElo: string;
	maxElo: string;
}

export function filterConnectionEntries(
	entries: ConnectionDirectoryEntry[],
	filter: FriendsFilterState
): ConnectionDirectoryEntry[] {
	const q = filter.query.trim().toLowerCase();
	const minVal = filter.minElo.trim() ? Number(filter.minElo) : null;
	const maxVal = filter.maxElo.trim() ? Number(filter.maxElo) : null;

	return entries.filter((entry) => {
		if (q) {
			const hit =
				entry.displayName.toLowerCase().includes(q) ||
				entry.username.toLowerCase().includes(q);
			if (!hit) return false;
		}
		if (filter.group === 'friends' && !entry.isFriend) return false;
		if (filter.group === 'coaches' && !entry.isMyCoach) return false;
		if (filter.group === 'students' && !entry.isMyStudent) return false;
		if (filter.onlineOnly && !entry.online) return false;
		if (minVal !== null && Number.isFinite(minVal)) {
			if (entry.elo === null || entry.elo < minVal) return false;
		}
		if (maxVal !== null && Number.isFinite(maxVal)) {
			if (entry.elo === null || entry.elo > maxVal) return false;
		}
		return true;
	});
}
