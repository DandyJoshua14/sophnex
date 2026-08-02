import { fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { uploadFlyer, getEventWithDetails, resolveFlyerUrl } from '$lib/events/db';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
	const supabase = createAdminClient();
	try {
		const event = await getEventWithDetails(supabase, params.id);
		const flyerUrl = await resolveFlyerUrl(supabase, event);
		return { event: { ...event, flyer_url: flyerUrl } };
	} catch (e) {
		throw error(404, 'Event not found');
	}
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const formData = await request.formData();
		const supabase = createAdminClient();
		const eventId = params.id;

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
		if (flyer && flyer.size > 0) {
			try {
				flyer_path = await uploadFlyer(supabase, eventId, flyer);
			} catch (e) {
				console.error('Flyer upload failed:', e);
			}
		}

		const updateData: Record<string, unknown> = {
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
			waitlist_enabled,
			updated_at: new Date().toISOString()
		};
		if (flyer_path) updateData.flyer_url = flyer_path;

		const { error: updateError } = await supabase.from('events').update(updateData).eq('id', eventId);
		if (updateError) return fail(400, { error: updateError.message });

		// Re-sync ticket types: delete existing and re-insert
		await supabase.from('event_ticket_types').delete().eq('event_id', eventId);
		const ticketNames = formData.getAll('ticket_name');
		const ticketPrices = formData.getAll('ticket_price');
		const ticketCapacities = formData.getAll('ticket_capacity');

		for (let i = 0; i < ticketNames.length; i++) {
			const name = ticketNames[i] as string;
			if (!name) continue;
			await supabase.from('event_ticket_types').insert({
				event_id: eventId,
				name,
				price: parseFloat(ticketPrices[i] as string) || 0,
				capacity: ticketCapacities[i] ? parseInt(ticketCapacities[i] as string) : null,
				sort_order: i
			});
		}

		// Re-sync custom fields
		await supabase.from('event_custom_fields').delete().eq('event_id', eventId);
		const fieldLabels = formData.getAll('field_label');
		const fieldTypes = formData.getAll('field_type');

		for (let i = 0; i < fieldLabels.length; i++) {
			const label = fieldLabels[i] as string;
			if (!label) continue;
			await supabase.from('event_custom_fields').insert({
				event_id: eventId,
				label,
				field_type: fieldTypes[i] as string || 'text',
				required: formData.getAll('field_required').includes(`field_required_${i}`),
				sort_order: i
			});
		}

		throw redirect(303, `/dashboard/events/${eventId}`);
	}
};
