import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ platform }) => {
	const cf = (platform as { cf?: { timezone?: string } } | undefined)?.cf;
	const timeZone = typeof cf?.timezone === 'string' && cf.timezone ? cf.timezone : null;
	return { timeZone };
};
