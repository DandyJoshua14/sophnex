import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/supabase/server';

function escapeIcsText(text: string): string {
	return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function toIcsDateTime(dateStr: string, timeStr: string): string {
	const [y, m, d] = dateStr.split('-');
	const [h, min] = timeStr.split(':');
	return `${y}${m}${d}T${h}${min}00`;
}

export const GET: RequestHandler = async ({ params }) => {
	const supabase = createAdminClient();
	const { data: event } = await supabase
		.from('events')
		.select('title, description, event_date, event_time, event_end_time, venue_name, venue_address')
		.eq('id', params.id)
		.single();

	if (!event) {
		return new Response('Event not found', { status: 404 });
	}

	const dtStart = toIcsDateTime(event.event_date, event.event_time);
	const dtEnd = event.event_end_time
		? toIcsDateTime(event.event_date, event.event_end_time)
		: `${dtStart.slice(0, 8)}T${String(Number(event.event_time.slice(0, 2)) + 2).padStart(2, '0')}${event.event_time.slice(3)}00`;

	const location = [event.venue_name, event.venue_address].filter(Boolean).join(', ');
	const description = event.description || '';

	const ics = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//BizOne//Event Registration//EN',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'BEGIN:VEVENT',
		`DTSTART:${dtStart}`,
		`DTEND:${dtEnd}`,
		`SUMMARY:${escapeIcsText(event.title)}`,
		`DESCRIPTION:${escapeIcsText(description)}`,
		location ? `LOCATION:${escapeIcsText(location)}` : '',
		`UID:${params.id}@sophnexone.com`,
		'STATUS:CONFIRMED',
		'BEGIN:VALARM',
		'TRIGGER:-PT1H',
		'ACTION:DISPLAY',
		'DESCRIPTION:Event starts in 1 hour',
		'END:VALARM',
		'END:VEVENT',
		'END:VCALENDAR'
	].filter(Boolean).join('\r\n');

	return new Response(ics, {
		status: 200,
		headers: {
			'Content-Type': 'text/calendar; charset=utf-8',
			'Content-Disposition': `attachment; filename="${event.title.replace(/[^a-zA-Z0-9]/g, '_')}.ics"`
		}
	});
};
