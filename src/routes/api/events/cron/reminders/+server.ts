import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { sendEventReminder } from '$lib/events/email';

const CRON_SECRET = typeof process !== 'undefined' ? process.env.CRON_SECRET : '';

export const POST: RequestHandler = async ({ request }) => {
	const authHeader = request.headers.get('authorization');
	if (!CRON_SECRET || authHeader !== `Bearer ${CRON_SECRET}`) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const supabase = createAdminClient();
	const now = new Date();
	const tomorrow = new Date(now);
	tomorrow.setDate(tomorrow.getDate() + 1);
	const tomorrowStr = tomorrow.toISOString().split('T')[0];

	// Find events happening tomorrow
	const { data: events } = await supabase
		.from('events')
		.select('*')
		.eq('event_date', tomorrowStr)
		.eq('status', 'published');

	if (!events || events.length === 0) {
		return json({ message: 'No events tomorrow', sent: 0 });
	}

	let totalSent = 0;

	for (const event of events) {
		const { data: registrations } = await supabase
			.from('event_registrations')
			.select('full_name, email, event_ticket_types(name)')
			.eq('event_id', event.id)
			.eq('status', 'confirmed');

		if (!registrations) continue;

		for (const reg of registrations) {
			const ttName = Array.isArray(reg.event_ticket_types)
				? (reg.event_ticket_types[0] as { name: string } | undefined)?.name
				: (reg.event_ticket_types as { name: string } | null)?.name;
			const result = await sendEventReminder({
				attendeeName: reg.full_name,
				attendeeEmail: reg.email,
				eventTitle: event.title,
				eventDate: event.event_date,
				eventTime: event.event_time,
				venueName: event.venue_name,
				venueAddress: event.venue_address,
				ticketTypeName: ttName ?? 'General',
				ticketPrice: 0,
				themeColour: event.theme_colour,
				eventId: event.id
			});
			if (result.sent) totalSent++;
		}
	}

	return json({ message: `Sent ${totalSent} reminder(s) for ${events.length} event(s)`, sent: totalSent });
};
