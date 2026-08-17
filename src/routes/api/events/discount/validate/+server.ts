import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { reserveEventDiscountCode, releaseEventDiscountReservation } from '$lib/events/db';
import { generateReference } from '$lib/events/paystack';

export const POST: RequestHandler = async ({ request }) => {
	const { eventId, ticketTypeId, email, discountCode } = await request.json();

	if (!eventId || !ticketTypeId || !email || !discountCode) {
		return json({ ok: false, error: 'Missing required fields' }, { status: 400 });
	}

	const supabase = createAdminClient();

	try {
		const { data: ticketType } = await supabase
			.from('event_ticket_types')
			.select('price')
			.eq('id', ticketTypeId)
			.single();

		if (!ticketType) {
			return json({ ok: false, error: 'Invalid ticket type' }, { status: 400 });
		}

		const originalAmount = Number(ticketType.price) || 0;
		const tempRef = generateReference('EVTVAL');

		const result = await reserveEventDiscountCode(supabase, {
			eventId,
			ticketTypeId,
			email,
			discountCode: discountCode.trim(),
			originalAmount,
			paymentReference: tempRef
		});

		// Release the reservation since this is just validation
		if (result.ok) {
			await releaseEventDiscountReservation(supabase, tempRef);
		}

		if (!result.ok) {
			return json({ ok: false, error: result.error ?? 'Invalid discount code' });
		}

		return json({
			ok: true,
			discountCode: result.discount_code,
			discountType: result.discount_type,
			discountValue: result.discount_value,
			discountAmount: result.discount_amount ?? 0,
			finalAmount: result.final_amount ?? originalAmount,
			originalAmount
		});
	} catch (e: any) {
		console.error('Discount validation error:', e);
		return json({ ok: false, error: 'Failed to validate discount code' }, { status: 500 });
	}
};
