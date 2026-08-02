import type { PageServerLoad } from './$types';
import { getEvents } from '$lib/events/db';
import { createAdminClient } from '$lib/supabase/server';

export const load: PageServerLoad = async ({ url }) => {
	const supabase = createAdminClient();
	const status = url.searchParams.get('status') ?? undefined;
	const search = url.searchParams.get('search') ?? undefined;

	const { data: events, total } = await getEvents(supabase, { status, search });

	const eventStats = await Promise.all(
		events.map(async (event) => {
			const { count: regCount } = await supabase
				.from('event_registrations')
				.select('id', { count: 'exact', head: true })
				.eq('event_id', event.id)
				.eq('status', 'confirmed');
			return { ...event, registration_count: regCount ?? 0 };
		})
	);

	return { events: eventStats, total };
};
