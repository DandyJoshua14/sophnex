import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { createEvent, createTicketType, createCustomField, uploadFlyer } from '$lib/events/db';

function parseOptionalInt(value: FormDataEntryValue | null): number | null {
	if (!value) return null;
	const parsed = Number.parseInt(String(value), 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseOptionalDateTime(value: FormDataEntryValue | null): string | null {
	if (!value) return null;
	const raw = String(value).trim();
	if (!raw) return null;
	const parsed = new Date(raw);
	return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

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

		let flyer_url: string | null = null;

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
				flyer_url = await uploadFlyer(supabase, event.id, flyer);
				await supabase.from('events').update({ flyer_url }).eq('id', event.id);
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

		const discountCodes = formData.getAll('discount_code');
		const discountTypes = formData.getAll('discount_type');
		const discountValues = formData.getAll('discount_value');
		const discountMaxUses = formData.getAll('discount_max_uses');
		const discountPerEmailLimits = formData.getAll('discount_per_email_limit');
		const discountStartsAt = formData.getAll('discount_starts_at');
		const discountEndsAt = formData.getAll('discount_ends_at');
		const discountDescriptions = formData.getAll('discount_description');

		for (let i = 0; i < discountCodes.length; i++) {
			const codeRaw = String(discountCodes[i] ?? '').trim();
			if (!codeRaw) continue;

			const value = Number.parseFloat(String(discountValues[i] ?? ''));
			if (!Number.isFinite(value) || value <= 0) {
				return fail(400, { error: `Discount value for code ${codeRaw} must be greater than 0` });
			}

			const startsAt = parseOptionalDateTime(discountStartsAt[i] ?? null);
			const endsAt = parseOptionalDateTime(discountEndsAt[i] ?? null);
			if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
				return fail(400, { error: `End date for code ${codeRaw} must be after start date` });
			}

			const { error: discountError } = await supabase.from('event_discount_codes').insert({
				event_id: event.id,
				code: codeRaw.toUpperCase(),
				description: String(discountDescriptions[i] ?? '').trim() || null,
				discount_type: String(discountTypes[i] ?? 'percentage') === 'fixed' ? 'fixed' : 'percentage',
				discount_value: Number(value.toFixed(2)),
				max_uses: parseOptionalInt(discountMaxUses[i] ?? null),
				per_email_limit: parseOptionalInt(discountPerEmailLimits[i] ?? null),
				starts_at: startsAt,
				ends_at: endsAt,
				active: formData.get(`discount_active_${i}`) === 'on'
			});

			if (discountError) return fail(400, { error: discountError.message });
		}

		throw redirect(303, `/dashboard/events/${event.id}`);
	}
};
