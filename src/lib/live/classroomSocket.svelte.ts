import type {
	ClientLiveFrame,
	LiveParticipant,
	ProjectedRoomState,
	ServerLiveFrame
} from '$lib/types/live';

export type SocketStatus =
	| 'idle'
	| 'connecting'
	| 'connected'
	| 'reconnecting'
	| 'unsupported_dev_mode'
	| 'closed';

/**
 * Svelte 5 Runes WebSocket client for live Blunderville classrooms.
 */
export class ClassroomSocketClient {
	status = $state<SocketStatus>('idle');
	participants = $state<LiveParticipant[]>([]);
	self = $state<LiveParticipant | null>(null);
	roomState = $state<ProjectedRoomState | null>(null);
	latencyMs = $state<number | null>(null);
	lastError = $state<string | null>(null);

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
		if (!trimmed) {
			return;
		}
		this.#send({ type: 'update_guest_name', displayName: trimmed });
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
			if (typeof event.data !== 'string') {
				return;
			}
			this.#handleFrame(event.data);
		});

		ws.addEventListener('close', () => {
			this.#ws = null;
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
			const res = await fetch(`/api/live/${encodeURIComponent(this.#joinCode)}`);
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
				return;
			}
			if (frame.type === 'room_state') {
				this.roomState = frame.state;
				return;
			}
			if (frame.type === 'chat_message' && this.roomState) {
				this.roomState = {
					...this.roomState,
					chat: [...this.roomState.chat, frame.message].slice(-100)
				};
				return;
			}
			if (frame.type === 'presence_sync') {
				this.participants = frame.participants;
				return;
			}
			if (frame.type === 'pong') {
				this.latencyMs = Math.max(0, Date.now() - frame.clientTs);
				return;
			}
			if (frame.type === 'error') {
				this.lastError = frame.message;
			}
		} catch {
			this.lastError = 'Received malformed server frame.';
		}
	}
}
