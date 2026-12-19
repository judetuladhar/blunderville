export interface GuestIdentity {
	guestId: string;
	displayName: string;
	createdAt: number;
}

export type RoomActor =
	| {
			kind: 'user';
			id: string;
			displayName: string;
			isCoach: boolean;
			isAdmin: boolean;
	  }
	| {
			kind: 'guest';
			id: string;
			displayName: string;
			isCoach: false;
			isAdmin: false;
	  };

export interface CreateCoachInput {
	username: string;
	displayName: string;
	password: string;
	alsoStudent?: boolean;
	bio?: string | null;
}

export interface CreateStudentInput {
	username: string;
	displayName: string;
	password: string;
	parentEmail?: string | null;
	chesscomUsername?: string | null;
	lichessUsername?: string | null;
	coachNote?: string | null;
	kidModeEnabled?: boolean;
	guardianPassword?: string | null;
}

export type AuthErrorCode =
	| 'INVALID_INPUT'
	| 'INVALID_RECOVERY'
	| 'UNAUTHORIZED'
	| 'FORBIDDEN'
	| 'CONFLICT'
	| 'NOT_FOUND';

export class AuthServiceError extends Error {
	readonly status: number;
	readonly code: AuthErrorCode;

	constructor(status: number, code: AuthErrorCode, message: string) {
		super(message);
		this.name = 'AuthServiceError';
		this.status = status;
		this.code = code;
	}
}
