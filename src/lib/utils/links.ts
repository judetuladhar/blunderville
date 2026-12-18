export interface SafeHomeworkLink {
	href: string;
	external: boolean;
}

/**
 * Allows only relative app paths (starting with '/' but not '//') or http/https URLs.
 * Blocks javascript:, data:, vbscript:, and protocol-relative targets.
 */
export function sanitizeHomeworkHref(rawUrl: string): SafeHomeworkLink | null {
	const trimmed = rawUrl.trim();
	if (!trimmed) {
		return null;
	}

	if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
		return { href: trimmed, external: false };
	}

	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
			return { href: parsed.href, external: true };
		}
		return null;
	} catch {
		return null;
	}
}
