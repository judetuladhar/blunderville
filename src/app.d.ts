/// <reference types="@cloudflare/workers-types" />

import type { GuestIdentity } from '$lib/types/auth';
import type { User } from '$lib/types/db';

declare global {
	namespace App {
		interface Locals {
			user: User | null;
			sessionId: string | null;
			guest: GuestIdentity | null;
		}

		interface Platform {
			env: {
				DB: D1Database;
				CLASSROOM_DO: DurableObjectNamespace;
				ASSETS: Fetcher;
				AUTH_SECRET?: string;
				GUEST_SIGNING_SECRET?: string;
				LICHESS_API_TOKEN?: string;
			};
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}
	}
}

export {};
