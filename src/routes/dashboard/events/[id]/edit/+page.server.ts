import { fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { uploadFlyer, getEventWithDetails, resolveFlyerUrl } from '$lib/events/db';
import { error } from '@sveltejs/kit';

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

		let flyer_url: string | null = null;
		if (flyer && flyer.size > 0) {
			try {
				flyer_url = await uploadFlyer(supabase, eventId, flyer);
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
		if (flyer_url) updateData.flyer_url = flyer_url;

		const { error: updateError } = await supabase.from('events').update(updateData).eq('id', eventId);
		if (updateError) return fail(400, { error: updateError.message });

		// ── Sync ticket types: update existing, insert new, delete removed ──
		const { data: existingTickets } = await supabase
			.from('event_ticket_types')
			.select('id')
			.eq('event_id', eventId);

		const existingIds = new Set((existingTickets ?? []).map((t: { id: string }) => t.id));
		const submittedIds = new Set<string>();

		const ticketIds = formData.getAll('ticket_id');
		const ticketNames = formData.getAll('ticket_name');
		const ticketPrices = formData.getAll('ticket_price');
		const ticketCapacities = formData.getAll('ticket_capacity');

		for (let i = 0; i < ticketNames.length; i++) {
			const name = ticketNames[i] as string;
			if (!name) continue;

			const id = ticketIds[i] as string | undefined;
			const ticketData = {
				name,
				price: parseFloat(ticketPrices[i] as string) || 0,
				capacity: ticketCapacities[i] ? parseInt(ticketCapacities[i] as string) : null,
				sort_order: i
			};

			if (id && existingIds.has(id)) {
				// Update existing ticket
				submittedIds.add(id);
				await supabase.from('event_ticket_types').update(ticketData).eq('id', id);
			} else {
				// Insert new ticket
				const { data: inserted } = await supabase
					.from('event_ticket_types')
					.insert({ event_id: eventId, ...ticketData })
					.select('id')
					.single();
				if (inserted) submittedIds.add(inserted.id);
			}
		}

		// Delete tickets that were removed
		for (const oldId of existingIds) {
			if (!submittedIds.has(oldId)) {
				await supabase.from('event_ticket_types').delete().eq('id', oldId);
			}
		}

		// ── Sync custom fields: update existing, insert new, delete removed ──
		const { data: existingFields } = await supabase
			.from('event_custom_fields')
			.select('id')
			.eq('event_id', eventId);

		const existingFieldIds = new Set((existingFields ?? []).map((f: { id: string }) => f.id));
		const submittedFieldIds = new Set<string>();

		const fieldIds = formData.getAll('field_id');
		const fieldLabels = formData.getAll('field_label');
		const fieldTypes = formData.getAll('field_type');

		for (let i = 0; i < fieldLabels.length; i++) {
			const label = fieldLabels[i] as string;
			if (!label) continue;

			const id = fieldIds[i] as string | undefined;
			const fieldData = {
				label,
				field_type: (fieldTypes[i] as string) || 'text',
				required: formData.getAll('field_required').includes(`field_required_${i}`),
				sort_order: i
			};

			if (id && existingFieldIds.has(id)) {
				submittedFieldIds.add(id);
				await supabase.from('event_custom_fields').update(fieldData).eq('id', id);
			} else {
				const { data: inserted } = await supabase
					.from('event_custom_fields')
					.insert({ event_id: eventId, ...fieldData })
					.select('id')
					.single();
				if (inserted) submittedFieldIds.add(inserted.id);
			}
		}

		for (const oldId of existingFieldIds) {
			if (!submittedFieldIds.has(oldId)) {
				await supabase.from('event_custom_fields').delete().eq('id', oldId);
			}
		}

		// ── Sync discount codes: update existing, insert new, delete removed ──
		const { data: existingDiscounts } = await supabase.from('event_discount_codes').select('id').eq('event_id', eventId);
		const existingDiscountIds = new Set((existingDiscounts ?? []).map((d: { id: string }) => d.id));
		const submittedDiscountIds = new Set<string>();

		const currentTicketIds = [...submittedIds];
		const discountIds = formData.getAll('discount_id');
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

			const type = String(discountTypes[i] ?? 'percentage') === 'fixed' ? 'fixed' : 'percentage';
			const maxUses = parseOptionalInt(discountMaxUses[i] ?? null);
			const perEmailLimit = parseOptionalInt(discountPerEmailLimits[i] ?? null);
			const startsAt = parseOptionalDateTime(discountStartsAt[i] ?? null);
			const endsAt = parseOptionalDateTime(discountEndsAt[i] ?? null);
			if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
				return fail(400, { error: `End date for code ${codeRaw} must be after start date` });
			}

			const rowId = String(discountIds[i] ?? '');
			const applicableTicketIds = formData
				.getAll(`discount_tickets_${i}`)
				.map((id) => String(id))
				.filter((id) => currentTicketIds.includes(id));

			const payload = {
				code: codeRaw.toUpperCase(),
				description: String(discountDescriptions[i] ?? '').trim() || null,
				discount_type: type,
				discount_value: Number(value.toFixed(2)),
				max_uses: maxUses,
				per_email_limit: perEmailLimit,
				starts_at: startsAt,
				ends_at: endsAt,
				active: formData.get(`discount_active_${i}`) === 'on',
				applicable_ticket_type_ids: applicableTicketIds.length > 0 ? applicableTicketIds : null,
				updated_at: new Date().toISOString()
			};

			if (rowId && existingDiscountIds.has(rowId)) {
				submittedDiscountIds.add(rowId);
				await supabase.from('event_discount_codes').update(payload).eq('id', rowId);
			} else {
				const { data: inserted, error: insertDiscountError } = await supabase
					.from('event_discount_codes')
					.insert({ event_id: eventId, ...payload })
					.select('id')
					.single();

				if (insertDiscountError) return fail(400, { error: insertDiscountError.message });
				if (inserted) submittedDiscountIds.add(inserted.id);
			}
		}

		for (const oldId of existingDiscountIds) {
			if (!submittedDiscountIds.has(oldId)) {
				await supabase.from('event_discount_codes').delete().eq('id', oldId);
			}
		}

		throw redirect(303, `/dashboard/events/${eventId}`);
	}
};
