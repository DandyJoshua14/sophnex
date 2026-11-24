import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { verifyTransaction, koboToNaira } from '$lib/events/paystack';
import { createRegistration, finalizeEventDiscountUsage, releaseEventDiscountReservation } from '$lib/events/db';
import { sendRegistrationConfirmation } from '$lib/events/email';

export const GET: RequestHandler = async ({ url, request }) => {
	const ref = url.searchParams.get('ref');
	const wantsJson = request.headers.get('accept')?.includes('application/json');

	if (!ref) {
		if (wantsJson) {
			return json({ success: false, error: 'Missing payment reference' }, { status: 400 });
		}
		return new Response('Missing payment reference', { status: 400 });
	}

	const supabase = createAdminClient();

	try {
		const result = await verifyTransaction(ref);

		if (result.status && result.data.status === 'success') {
			const { data: pending } = await supabase
				.from('event_pending_registrations')
				.select('*')
				.eq('payment_reference', ref)
				.maybeSingle();

			if (!pending) {
				const { data: existingReg } = await supabase
					.from('event_registrations')
					.select('event_id')
					.eq('payment_reference', ref)
					.maybeSingle();

				if (existingReg) {
					if (wantsJson) {
						return json({ success: true, event_id: existingReg.event_id, alreadyProcessed: true });
					}
					return new Response(redirectHtml(existingReg.event_id), {
						status: 200,
						headers: { 'Content-Type': 'text/html' }
					});
				}
				if (wantsJson) {
					return json({ success: false, error: 'Registration data not found' }, { status: 404 });
				}
				return new Response('Registration data not found', { status: 404 });
			}

			const paidAmount = koboToNaira(result.data.amount);
			const expectedAmount = Number(pending.final_amount ?? pending.base_price ?? 0);
			if (Math.abs(paidAmount - expectedAmount) > 0.01) {
				await releaseEventDiscountReservation(supabase, ref);
				await supabase.from('event_pending_registrations').delete().eq('payment_reference', ref);
				if (wantsJson) {
					return json({ success: false, error: 'Paid amount does not match expected amount', event_id: pending.event_id }, { status: 400 });
				}
				return new Response(paymentFailedHtml(pending.event_id), {
					status: 200,
					headers: { 'Content-Type': 'text/html' }
				});
			}

			const registration = await createRegistration(supabase, {
				event_id: pending.event_id,
				ticket_type_id: pending.ticket_type_id,
				full_name: pending.full_name,
				email: pending.email,
				phone: pending.phone ?? undefined,
				custom_field_data: pending.custom_field_data ?? undefined,
				status: 'confirmed',
				payment_reference: ref,
				check_in_code: pending.check_in_code,
				base_price: pending.base_price ?? null,
				discount_code_id: pending.discount_code_id ?? null,
				discount_code: pending.discount_code ?? null,
				discount_type: pending.discount_type ?? null,
				discount_value: pending.discount_value ?? null,
				discount_amount: pending.discount_amount ?? 0,
				final_amount: pending.final_amount ?? paidAmount,
				payment_amount: paidAmount,
				payment_channel: result.data.channel
			});

			await finalizeEventDiscountUsage(supabase, {
				paymentReference: ref,
				registrationId: registration.id,
				paidAmount
			});

			await supabase.rpc('increment_ticket_sold_count', { p_ticket_type_id: pending.ticket_type_id });
			await supabase.from('event_pending_registrations').delete().eq('payment_reference', ref);

			const { data: event } = await supabase.from('events').select('*').eq('id', pending.event_id).single();
			const { data: ticketType } = await supabase.from('event_ticket_types').select('name, price').eq('id', pending.ticket_type_id).single();

			if (event) {
				await sendRegistrationConfirmation({
					attendeeName: pending.full_name,
					attendeeEmail: pending.email,
					eventTitle: event.title,
					eventDate: event.event_date,
					eventTime: event.event_time,
					eventEndTime: event.event_end_time,
					venueName: event.venue_name ?? null,
					venueAddress: event.venue_address ?? null,
					ticketTypeName: ticketType?.name ?? 'General',
					ticketPrice: pending.final_amount ?? ticketType?.price ?? 0,
					checkInCode: pending.check_in_code,
					themeColour: event.theme_colour,
					eventId: event.id
				});
			}

			if (wantsJson) {
				return json({
					success: true,
					event_id: pending.event_id,
					registration: {
						email: pending.email,
						check_in_code: pending.check_in_code,
						full_name: pending.full_name
					},
					email: pending.email,
					check_in_code: pending.check_in_code
				});
			}
			return new Response(redirectHtml(pending.event_id), {
				status: 200,
				headers: { 'Content-Type': 'text/html' }
			});
		}

		// Payment not successful
		const { data: pending } = await supabase
			.from('event_pending_registrations')
			.select('event_id')
			.eq('payment_reference', ref)
			.maybeSingle();

		if (pending) {
			await supabase.from('event_pending_registrations').delete().eq('payment_reference', ref);
			await releaseEventDiscountReservation(supabase, ref);
		}

		if (wantsJson) {
			return json({ success: false, error: 'Payment was not successful', event_id: pending?.event_id });
		}
		return new Response(paymentFailedHtml(pending?.event_id), {
			status: 200,
			headers: { 'Content-Type': 'text/html' }
		});
	} catch (e) {
		console.error('Paystack verify error:', e);
		if (wantsJson) {
			return json({ success: false, error: 'Verification failed' }, { status: 500 });
		}
		return new Response('Verification failed', { status: 500 });
	}
};

function redirectHtml(eventId: string): string {
	const target = `/event/${eventId}?payment=success`;
	return `<!DOCTYPE html>
<html><head>
  <title>Payment Successful</title>
  <meta http-equiv="refresh" content="0;url=${target}">
  <script>
    try { top.location.href = '${target}'; } catch(e) { window.location.href = '${target}'; }
  </script>
</head>
<body style="font-family:system-ui;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f0fdf4;">
  <div style="text-align:center;">
    <div style="font-size:48px;margin-bottom:16px;">&#10003;</div>
    <h1 style="color:#166534;font-size:24px;">Payment Successful!</h1>
    <p style="color:#555;margin-top:8px;">Redirecting you back...</p>
  </div>
</body></html>`;
}

function paymentFailedHtml(eventId?: string): string {
	const target = eventId ? `/event/${eventId}?payment=failed` : '/';
	return `<!DOCTYPE html>
<html><head>
  <title>Payment Not Completed</title>
  <meta http-equiv="refresh" content="0;url=${target}">
  <script>
    setTimeout(() => {
      try { top.location.href = '${target}'; } catch(e) { window.location.href = '${target}'; }
    }, 1500);
  </script>
</head>
<body style="font-family:system-ui;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#fef2f2;">
  <div style="text-align:center;">
    <div style="font-size:48px;margin-bottom:16px;">&#10007;</div>
    <h1 style="color:#991b1b;font-size:24px;">Payment Not Completed</h1>
    <p style="color:#555;margin-top:8px;">Redirecting you back...</p>
  </div>
</body></html>`;
}
