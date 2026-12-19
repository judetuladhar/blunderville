import type {
	BoardAnnotations,
	EvalGlyph,
	MoveGlyph,
	NicheGlyph,
	PromotionPiece
} from '$lib/chess/types';
import type { ClassroomSettings } from '$lib/types/db';
import type {
	ClientLiveFrame,
	LiveParticipant,
	ParticipantPermissionsOverride,
	ProjectedRoomState,
	ServerLiveFrame
} from '$lib/types/live';

export type SocketStatus =
	| 'idle'
	| 'connecting'
	| 'connected'
	| 'reconnecting'
	| 'unsupported_dev_mode'
	| 'kicked'
	| 'closed';

/**
 * Svelte 5 Runes WebSocket client for live Blunderville classrooms.
 */
export class ClassroomSocketClient {
	status = $state<SocketStatus>('idle');
	participants = $state<LiveParticipant[]>([]);
	self = $state<LiveParticipant | null>(null);
	roomState = $state<ProjectedRoomState | null>(null);
	stateVersion = $state(0);
	errorVersion = $state(0);
	lastSyncPulse = $state<{ chapterId: string; nodeId: string; issuedAt: number } | null>(null);
	latencyMs = $state<number | null>(null);
	lastError = $state<string | null>(null);
	kickedMessage = $state<string | null>(null);

	#ws: WebSocket | null = null;
	#joinCode = '';
	#reconnectAttempt = 0;
	#reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	#manuallyClosed = false;
	#everOpened = false;

	connect(joinCode: string): void {
		if (typeof window === 'undefined') {
			return;
		}
		this.disconnect();
		this.#manuallyClosed = false;
		this.#joinCode = joinCode;
		this.#reconnectAttempt = 0;
		this.#openSocket(false);
	}

	sendPing(): void {
		this.#send({ type: 'ping', clientTs: Date.now() });
	}

	updateGuestName(displayName: string): void {
		const trimmed = displayName.trim().slice(0, 32);
		if (!trimmed) return;
		this.#send({ type: 'update_guest_name', displayName: trimmed });
	}

	toggleRaiseHand(): void {
		this.#send({ type: 'toggle_raise_hand' });
	}

	sendChat(text: string): void {
		const trimmed = text.trim().slice(0, 500);
		if (!trimmed) return;
		this.#send({ type: 'send_chat', text: trimmed });
	}

	selectChapter(chapterId: string): void {
		this.#send({ type: 'select_chapter', chapterId });
	}

	addLiveChapter(title: string, mode: 'blank' | 'fen' | 'pgn', payload?: string): void {
		this.#send({ type: 'add_live_chapter', title, mode, payload });
	}

	playMove(chapterId: string, from: string, to: string, promotion?: PromotionPiece): void {
		this.#send({ type: 'play_move', chapterId, from, to, promotion });
	}

	navigateNode(chapterId: string, nodeId: string): void {
		this.#send({ type: 'navigate_node', chapterId, nodeId });
	}

	setAnnotations(chapterId: string, nodeId: string, annotations: BoardAnnotations): void {
		this.#send({ type: 'set_annotations', chapterId, nodeId, annotations });
	}

	setGlyphsOrComment(
		chapterId: string,
		nodeId: string,
		patch: {
			glyph?: MoveGlyph | null;
			evalGlyph?: EvalGlyph | null;
			nicheGlyph?: NicheGlyph | null;
			comment?: string | null;
			commentLabel?: string | null;
		}
	): void {
		this.#send({ type: 'set_glyphs_or_comment', chapterId, nodeId, ...patch });
	}

	freeEditFen(chapterId: string, fen: string, lastMoveUci?: string | null): void {
		this.#send({ type: 'free_edit_fen', chapterId, fen, lastMoveUci });
	}

	updateRoomSettings(settings: Partial<ClassroomSettings>, globalFreeze?: boolean): void {
		this.#send({ type: 'update_room_settings', settings, globalFreeze });
	}

	setStudentOverride(
		targetActorId: string,
		override: ParticipantPermissionsOverride | null,
		clearHand?: boolean
	): void {
		this.#send({ type: 'set_student_override', targetActorId, override, clearHand });
	}

	syncEveryoneToCoach(): void {
		this.#send({ type: 'sync_everyone_to_coach' });
	}

	syncAndFreeze(freeze: boolean): void {
		this.#send({ type: 'sync_and_freeze', freeze });
	}

	coachRenameParticipant(targetActorId: string, displayName: string): void {
		const trimmed = displayName.trim().slice(0, 32);
		if (!trimmed) return;
		this.#send({ type: 'coach_rename_participant', targetActorId, displayName: trimmed });
	}

	kickParticipant(targetActorId: string): void {
		this.#send({ type: 'kick_participant', targetActorId });
	}

	unkickParticipant(targetActorId: string): void {
		this.#send({ type: 'unkick_participant', targetActorId });
	}

	deleteChatMessage(messageId: string): void {
		this.#send({ type: 'delete_chat_message', messageId });
	}

	endSession(): void {
		this.#send({ type: 'end_session' });
	}

	reopenSession(): void {
		this.#send({ type: 'reopen_session' });
	}

	disconnect(): void {
		this.#manuallyClosed = true;
		if (this.#reconnectTimer !== null) {
			clearTimeout(this.#reconnectTimer);
			this.#reconnectTimer = null;
		}
		if (this.#ws) {
			try {
				this.#ws.close(1000, 'Client disconnect');
			} catch {
				// Ignore close error
			}
			this.#ws = null;
		}
		this.status = 'closed';
	}

	#openSocket(isReconnect: boolean): void {
		this.status = isReconnect ? 'reconnecting' : 'connecting';
		this.lastError = null;
		this.#everOpened = false;

		const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
		const url = `${protocol}//${window.location.host}/api/live/${encodeURIComponent(this.#joinCode)}`;

		const ws = new WebSocket(url);
		this.#ws = ws;

		ws.addEventListener('open', () => {
			this.#everOpened = true;
			this.#reconnectAttempt = 0;
			this.status = 'connected';
		});

		ws.addEventListener('message', (event) => {
			if (typeof event.data !== 'string') return;
			this.#handleFrame(event.data);
		});

		ws.addEventListener('close', (event) => {
			this.#ws = null;
			if (this.status === 'kicked') {
				return;
			}
			if (event.code === 1008) {
				this.kickedMessage = this.kickedMessage ?? 'You were removed from this classroom by the coach.';
				this.status = 'kicked';
				this.#manuallyClosed = true;
				return;
			}
			if (this.#manuallyClosed) {
				this.status = 'closed';
				return;
			}
			if (!this.#everOpened && this.#reconnectAttempt === 0) {
				void this.#probeDevModeAndMaybeReconnect();
				return;
			}
			this.#scheduleReconnect();
		});
	}

	async #probeDevModeAndMaybeReconnect(): Promise<void> {
		try {
			const res = await fetch(`/api/live/${encodeURIComponent(this.#joinCode)}?probe=1`);
			if (res.status === 501) {
				this.status = 'unsupported_dev_mode';
				return;
			}
		} catch {
			// Network offline; fall through to reconnect
		}
		if (!this.#manuallyClosed) {
			this.#scheduleReconnect();
		}
	}

	#scheduleReconnect(): void {
		const delayMs = Math.min(1000 * 2 ** this.#reconnectAttempt, 15_000);
		this.#reconnectAttempt += 1;
		this.status = 'reconnecting';
		this.#reconnectTimer = setTimeout(() => {
			this.#reconnectTimer = null;
			if (!this.#manuallyClosed) {
				this.#openSocket(true);
			}
		}, delayMs);
	}

	#send(frame: ClientLiveFrame): void {
		if (this.#ws && this.#ws.readyState === WebSocket.OPEN) {
			this.#ws.send(JSON.stringify(frame));
		}
	}

	#handleFrame(raw: string): void {
		try {
			const frame = JSON.parse(raw) as ServerLiveFrame;
			if (frame.type === 'welcome') {
				this.self = frame.self;
				this.participants = frame.participants;
				this.roomState = frame.state;
				this.stateVersion += 1;
				return;
			}
			if (frame.type === 'room_state') {
				this.roomState = frame.state;
				this.stateVersion += 1;
				return;
			}
			if (frame.type === 'sync_pulse') {
				this.lastSyncPulse = {
					chapterId: frame.chapterId,
					nodeId: frame.nodeId,
					issuedAt: frame.issuedAt
				};
				return;
			}
			if (frame.type === 'presence_sync') {
				this.participants = frame.participants;
				return;
			}
			if (frame.type === 'chat_message' && this.roomState) {
				this.roomState = {
					...this.roomState,
					chat: [...this.roomState.chat, frame.message].slice(-100)
				};
				return;
			}
			if (frame.type === 'pong') {
				this.latencyMs = Math.max(0, Date.now() - frame.clientTs);
				return;
			}
			if (frame.type === 'kicked') {
				this.kickedMessage = frame.message;
				this.status = 'kicked';
				this.#manuallyClosed = true;
				if (this.#reconnectTimer !== null) {
					clearTimeout(this.#reconnectTimer);
					this.#reconnectTimer = null;
				}
				try {
					this.#ws?.close(1008, 'Removed by coach');
				} catch {
					// Ignore close error
				}
				this.#ws = null;
				return;
			}
			if (frame.type === 'error') {
				this.lastError = frame.message;
				this.errorVersion += 1;
			}
		} catch {
			this.lastError = 'Received malformed server frame.';
		}
	}
}
