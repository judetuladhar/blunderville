/// <reference types="@cloudflare/workers-types" />

namespace App {
	interface Platform {
		env: {
			DB: D1Database;
			CLASSROOM_DO: DurableObjectNamespace;
			ASSETS: Fetcher;
		};
		ctx: ExecutionContext;
		caches: CacheStorage;
		cf?: IncomingRequestCfProperties;
	}
}
