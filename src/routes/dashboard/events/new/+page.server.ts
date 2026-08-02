import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { createEvent, createTicketType, createCustomField, uploadFlyer } from '$lib/events/db';

export const load: PageServerLoad = async () => {
	return {};
};

export const actions: Actions = {
	default: async ({ request }) => {
		const formData = await request.formData();
		const supabase = createAdminClient();

		const title = formData.get('title') as string;
		const description = formData.get('description') as string;
		const event_date = formData.get('event_date') as string;
		const event_time = formData.get('event_time') as string;
		const event_end_time = formData.get('event_end_time') as string || null;
		const venue_name = formData.get('venue_name') as string || null;
		const venue_address = formData.get('venue_address') as string || null;
		const theme_colour = formData.get('theme_colour') as string || '#090138';
		const status = formData.get('status') as string || 'draft';
		const capacity = formData.get('capacity') as string;
		const waitlist_enabled = formData.get('waitlist_enabled') === 'on';
		const flyer = formData.get('flyer') as File | null;

		if (!title || !event_date || !event_time) {
			return fail(400, { error: 'Title, date, and time are required' });
		}

		let flyer_path: string | null = null;

		const { data: event, error: eventError } = await supabase
			.from('events')
			.insert({
				title,
				description: description || null,
				event_date,
				event_time,
				event_end_time: event_end_time || null,
				venue_name,
				venue_address,
				theme_colour,
				status,
				capacity: capacity ? parseInt(capacity) : null,
				waitlist_enabled
			})
			.select()
			.single();

		if (eventError) {
			return fail(400, { error: eventError.message });
		}

		if (flyer && flyer.size > 0) {
			try {
				flyer_path = await uploadFlyer(supabase, event.id, flyer);
				await supabase.from('events').update({ flyer_url: flyer_path }).eq('id', event.id);
			} catch (e) {
				console.error('Flyer upload failed:', e);
			}
		}

		const ticketNames = formData.getAll('ticket_name');
		const ticketPrices = formData.getAll('ticket_price');
		const ticketCapacities = formData.getAll('ticket_capacity');

		for (let i = 0; i < ticketNames.length; i++) {
			const name = ticketNames[i] as string;
			if (!name) continue;
			const price = parseFloat(ticketPrices[i] as string) || 0;
			const cap = ticketCapacities[i] ? parseInt(ticketCapacities[i] as string) : null;
			await supabase.from('event_ticket_types').insert({
				event_id: event.id,
				name,
				price,
				capacity: cap,
				sort_order: i
			});
		}

		const fieldLabels = formData.getAll('field_label');
		const fieldTypes = formData.getAll('field_type');
		const fieldRequired = formData.getAll('field_required');

		for (let i = 0; i < fieldLabels.length; i++) {
			const label = fieldLabels[i] as string;
			if (!label) continue;
			const field_type = fieldTypes[i] as string || 'text';
			const required = fieldRequired.includes(`field_required_${i}`);
			await supabase.from('event_custom_fields').insert({
				event_id: event.id,
				label,
				field_type,
				required,
				sort_order: i
			});
		}

		throw redirect(303, `/dashboard/events/${event.id}`);
	}
};
