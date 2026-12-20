import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		themePrefs: locals.user?.themePrefs ?? null,
		isAuthenticated: Boolean(locals.user)
	};
};
