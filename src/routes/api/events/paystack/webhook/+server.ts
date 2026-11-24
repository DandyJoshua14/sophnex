import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { verifyTransaction, koboToNaira } from '$lib/events/paystack';
import { createRegistration, finalizeEventDiscountUsage, releaseEventDiscountReservation } from '$lib/events/db';
import { sendRegistrationConfirmation } from '$lib/events/email';
import crypto from 'crypto';

function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
	const hash = crypto.createHmac('sha512', secret).update(payload).digest('hex');
	return hash === signature;
}

export const POST: RequestHandler = async ({ request }) => {
	const rawBody = await request.text();
	const signature = request.headers.get('x-paystack-signature') ?? '';

	// Verify webhook signature
	const secret = process.env.PAYSTACK_SECRET_KEY;
	if (secret) {
		const isValid = verifyWebhookSignature(rawBody, signature, secret);
		if (!isValid) {
			return json({ error: 'Invalid signature' }, { status: 401 });
		}
	}

	let body: any;
	try {
		body = JSON.parse(rawBody);
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	const event = body.event;
	const data = body.data;

	if (event !== 'charge.success') {
		return json({ received: true });
	}

	const reference = data?.reference;
	if (!reference) {
		return json({ error: 'No reference' }, { status: 400 });
	}

	const supabase = createAdminClient();

	try {
		// Check if registration already exists (verify callback hit first)
		const { data: existingReg } = await supabase
			.from('event_registrations')
			.select('id, event_id')
			.eq('payment_reference', reference)
			.maybeSingle();

		if (existingReg) {
			return json({ received: true });
		}

		// Look up pending registration data
		const { data: pending } = await supabase
			.from('event_pending_registrations')
			.select('*')
			.eq('payment_reference', reference)
			.maybeSingle();

		if (!pending) {
			console.warn('Webhook: no pending registration for reference', reference);
			return json({ received: true });
		}

		// Verify with Paystack API to be safe
		const verifyResult = await verifyTransaction(reference);
		if (!verifyResult.status || verifyResult.data.status !== 'success') {
			await releaseEventDiscountReservation(supabase, reference);
			await supabase.from('event_pending_registrations').delete().eq('payment_reference', reference);
			return json({ received: true });
		}

		const paidAmount = koboToNaira(verifyResult.data.amount);
		const expectedAmount = Number(pending.final_amount ?? pending.base_price ?? 0);
		if (Math.abs(paidAmount - expectedAmount) > 0.01) {
			await releaseEventDiscountReservation(supabase, reference);
			await supabase.from('event_pending_registrations').delete().eq('payment_reference', reference);
			return json({ received: true });
		}

		// Create the real registration
		const registration = await createRegistration(supabase, {
			event_id: pending.event_id,
			ticket_type_id: pending.ticket_type_id,
			full_name: pending.full_name,
			email: pending.email,
			phone: pending.phone ?? undefined,
			custom_field_data: pending.custom_field_data ?? undefined,
			status: 'confirmed',
			payment_reference: reference,
			check_in_code: pending.check_in_code,
			base_price: pending.base_price ?? null,
			discount_code_id: pending.discount_code_id ?? null,
			discount_code: pending.discount_code ?? null,
			discount_type: pending.discount_type ?? null,
			discount_value: pending.discount_value ?? null,
			discount_amount: pending.discount_amount ?? 0,
			final_amount: pending.final_amount ?? paidAmount,
			payment_amount: paidAmount,
			payment_channel: verifyResult.data.channel
		});

		await finalizeEventDiscountUsage(supabase, {
			paymentReference: reference,
			registrationId: registration.id,
			paidAmount
		});

		// Increment sold count
		await supabase.rpc('increment_ticket_sold_count', { p_ticket_type_id: pending.ticket_type_id });

		// Delete pending data
		await supabase.from('event_pending_registrations').delete().eq('payment_reference', reference);

		// Send confirmation email
		const { data: eventData } = await supabase.from('events').select('*').eq('id', pending.event_id).single();
		const { data: ticketType } = await supabase.from('event_ticket_types').select('name, price').eq('id', pending.ticket_type_id).single();

		if (eventData) {
			await sendRegistrationConfirmation({
				attendeeName: pending.full_name,
				attendeeEmail: pending.email,
				eventTitle: eventData.title,
				eventDate: eventData.event_date,
				eventTime: eventData.event_time,
				eventEndTime: eventData.event_end_time,
				venueName: eventData.venue_name ?? null,
				venueAddress: eventData.venue_address ?? null,
				ticketTypeName: ticketType?.name ?? 'General',
				ticketPrice: pending.final_amount ?? ticketType?.price ?? 0,
				checkInCode: pending.check_in_code,
				themeColour: eventData.theme_colour,
				eventId: eventData.id
			});
		}

		return json({ received: true });
	} catch (e) {
		console.error('Webhook processing error:', e);
		return json({ error: 'Processing failed' }, { status: 500 });
	}
};
