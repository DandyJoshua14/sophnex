import type { PageServerLoad } from './$types';
import { getEvents, resolveEventsFlyers } from '$lib/events/db';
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

	const resolvedEvents = await resolveEventsFlyers(supabase, eventStats);

	// Global metrics
	const now = new Date();
	const todayStr = now.toISOString().split('T')[0];
	const thirtyDaysAgo = new Date(now);
	thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
	const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];

	const [
		{ count: totalEvents },
		{ count: publishedEvents },
		{ count: totalRegistrations },
		{ count: recentRegistrations },
		{ count: totalCheckins }
	] = await Promise.all([
		supabase.from('events').select('id', { count: 'exact', head: true }),
		supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'published'),
		supabase.from('event_registrations').select('id', { count: 'exact', head: true }).eq('status', 'confirmed'),
		supabase.from('event_registrations').select('id', { count: 'exact', head: true }).eq('status', 'confirmed').gte('created_at', thirtyDaysAgoStr),
		supabase.from('event_checkins').select('id', { count: 'exact', head: true })
	]);

	const metrics = {
		totalEvents: totalEvents ?? 0,
		publishedEvents: publishedEvents ?? 0,
		totalRegistrations: totalRegistrations ?? 0,
		recentRegistrations: recentRegistrations ?? 0,
		totalCheckins: totalCheckins ?? 0
	};

	return { events: resolvedEvents, total, metrics };
};
