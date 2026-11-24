import { fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import {
	getEventWithDetails,
	createRegistration,
	getRegistrationCountForTicketType,
	generateCheckInCode,
	getRegistrationByEmailAndEvent,
	resolveFlyerUrl,
	reserveEventDiscountCode,
	releaseEventDiscountReservation,
	finalizeEventDiscountUsage
} from '$lib/events/db';
import { sendRegistrationConfirmation } from '$lib/events/email';
import { initializeTransaction, generateReference, nairaToKobo } from '$lib/events/paystack';
import { generateCheckInQR } from '$lib/events/qr';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params, url }) => {
	const supabase = createAdminClient();
	try {
		const event = await getEventWithDetails(supabase, params.id);
		if (event.status === 'draft') throw error(404, 'Event not found');
		if (event.status === 'cancelled') throw error(404, 'Event has been cancelled');
		const flyerUrl = await resolveFlyerUrl(supabase, event);

		// If returning from successful payment, fetch the registration
		const paymentStatus = url.searchParams.get('payment');
		let successRegistration = null;
		let successQR = null;
		if (paymentStatus === 'success') {
			const { data: reg } = await supabase
				.from('event_registrations')
				.select('full_name, email, check_in_code')
				.eq('event_id', params.id)
				.eq('status', 'confirmed')
				.order('created_at', { ascending: false })
				.limit(1)
				.maybeSingle();
			successRegistration = reg;
			if (reg?.check_in_code) {
				successQR = await generateCheckInQR(reg.check_in_code, params.id);
			}
		}

		return {
			event: { ...event, flyer_url: flyerUrl },
			successRegistration,
			successQR,
			paymentStatus
		};
	} catch (e: any) {
		if (e?.status === 404) throw e;
		throw error(404, 'Event not found');
	}
};

export const actions: Actions = {
	register: async ({ request, params, url }) => {
		const formData = await request.formData();
		const supabase = createAdminClient();
		const eventId = params.id;

		const full_name = formData.get('full_name') as string;
		const email = formData.get('email') as string;
		const phone = formData.get('phone') as string || null;
		const ticket_type_id = formData.get('ticket_type_id') as string;
		const discountCodeInput = (formData.get('discount_code') as string | null)?.trim() ?? '';

		if (!full_name || !email || !ticket_type_id) {
			return fail(400, { error: 'Name, email, and ticket selection are required' });
		}

		// Check for duplicate (only confirmed/pending, not cancelled)
		const existing = await getRegistrationByEmailAndEvent(supabase, eventId, email);
		if (existing) {
			return fail(400, { error: 'You have already registered for this event with this email' });
		}

		// Check capacity
		const { data: ticketType } = await supabase.from('event_ticket_types').select('*').eq('id', ticket_type_id).single();
		if (!ticketType) return fail(400, { error: 'Invalid ticket type' });

		if (ticketType.capacity) {
			const sold = await getRegistrationCountForTicketType(supabase, ticket_type_id);
			if (sold >= ticketType.capacity) {
				const { data: event } = await supabase.from('events').select('waitlist_enabled').eq('id', eventId).single();
				if (event?.waitlist_enabled) {
					const customData: Record<string, unknown> = {};
					for (const [key, value] of formData.entries()) {
						if (key.startsWith('cf_')) customData[key.slice(3)] = value;
					}
					const reg = await createRegistration(supabase, {
						event_id: eventId,
						ticket_type_id,
						full_name,
						email,
						phone: phone ?? undefined,
						custom_field_data: Object.keys(customData).length > 0 ? customData : undefined,
						status: 'waitlisted',
						check_in_code: generateCheckInCode()
					});
					return { success: true, waitlisted: true, registration: reg };
				}
				return fail(400, { error: 'This ticket type is sold out' });
			}
		}

		// Collect custom field data
		const customData: Record<string, unknown> = {};
		for (const [key, value] of formData.entries()) {
			if (key.startsWith('cf_')) customData[key.slice(3)] = value;
		}

		const check_in_code = generateCheckInCode();
		const basePrice = Number(ticketType.price) || 0;
		let finalAmount = basePrice;
		let discountData: {
			discount_code_id: string | null;
			discount_code: string | null;
			discount_type: 'percentage' | 'fixed' | null;
			discount_value: number | null;
			discount_amount: number;
		} = {
			discount_code_id: null,
			discount_code: null,
			discount_type: null,
			discount_value: null,
			discount_amount: 0
		};

		const reservationReference = generateReference('EVTDISC');
		if (discountCodeInput) {
			const reservation = await reserveEventDiscountCode(supabase, {
				eventId,
				ticketTypeId: ticket_type_id,
				email,
				discountCode: discountCodeInput,
				originalAmount: basePrice,
				paymentReference: reservationReference
			});

			if (!reservation.ok) {
				return fail(400, { error: reservation.error ?? 'Invalid discount code' });
			}

			finalAmount = reservation.final_amount ?? basePrice;
			discountData = {
				discount_code_id: reservation.discount_code_id,
				discount_code: reservation.discount_code,
				discount_type: reservation.discount_type,
				discount_value: reservation.discount_value,
				discount_amount: reservation.discount_amount ?? 0
			};
		}

		const isPaid = finalAmount > 0;

		if (isPaid) {
			// ── Paid ticket: store pending data, then init Paystack ──
			// Registration is NOT created yet — only created after payment succeeds
			const paymentRef = generateReference('EVT');
			if (discountCodeInput) {
				await releaseEventDiscountReservation(supabase, reservationReference);
				const paidReservation = await reserveEventDiscountCode(supabase, {
					eventId,
					ticketTypeId: ticket_type_id,
					email,
					discountCode: discountCodeInput,
					originalAmount: basePrice,
					paymentReference: paymentRef
				});

				if (!paidReservation.ok) {
					return fail(400, { error: paidReservation.error ?? 'Invalid discount code' });
				}

				finalAmount = paidReservation.final_amount ?? basePrice;
				discountData = {
					discount_code_id: paidReservation.discount_code_id,
					discount_code: paidReservation.discount_code,
					discount_type: paidReservation.discount_type,
					discount_value: paidReservation.discount_value,
					discount_amount: paidReservation.discount_amount ?? 0
				};
			}

			// Store form data in pending table (no real registration yet)
			const { error: pendingError } = await supabase.from('event_pending_registrations').insert({
				event_id: eventId,
				ticket_type_id,
				full_name,
				email,
				phone: phone ?? undefined,
				custom_field_data: Object.keys(customData).length > 0 ? customData : null,
				payment_reference: paymentRef,
				check_in_code,
				base_price: basePrice,
				discount_code_id: discountData.discount_code_id,
				discount_code: discountData.discount_code,
				discount_type: discountData.discount_type,
				discount_value: discountData.discount_value,
				discount_amount: discountData.discount_amount,
				final_amount: finalAmount
			});

			if (pendingError) {
				if (discountCodeInput) {
					await releaseEventDiscountReservation(supabase, paymentRef);
				}
				console.error('Failed to store pending registration:', pendingError);
				return fail(500, { error: 'Failed to initialize registration. Please try again.' });
			}

			// Initialize Paystack transaction
			try {
				const callbackUrl = `${url.origin}/api/events/paystack/verify?ref=${paymentRef}`;
				const paystackResult = await initializeTransaction({
					email,
					amount: nairaToKobo(finalAmount),
					reference: paymentRef,
					callback_url: callbackUrl,
					metadata: {
						payment_reference: paymentRef,
						event_id: eventId,
						event_title: (await supabase.from('events').select('title').eq('id', eventId).single()).data?.title,
						ticket_name: ticketType.name,
						ticket_base_price: basePrice,
						discount_code: discountData.discount_code,
						discount_amount: discountData.discount_amount,
						final_amount: finalAmount,
						customer_name: full_name,
						customer_email: email
					}
				});

				return {
					needsPayment: true,
					authorizationUrl: paystackResult.data.authorization_url,
					reference: paymentRef,
					amount: finalAmount,
					baseAmount: basePrice,
					discountAmount: discountData.discount_amount,
					discountCode: discountData.discount_code,
					ticketName: ticketType.name,
					pendingCheckInCode: check_in_code
				};
			} catch (e: any) {
				// Payment init failed — remove pending data so slot reopens
				await supabase.from('event_pending_registrations').delete().eq('payment_reference', paymentRef);
				if (discountCodeInput) {
					await releaseEventDiscountReservation(supabase, paymentRef);
				}
				return fail(500, { error: e.message ?? 'Payment initialization failed. Please try again.' });
			}
		}

		// ── Free ticket: confirm immediately ──
		const freeReference = discountCodeInput ? reservationReference : undefined;
		const registration = await createRegistration(supabase, {
			event_id: eventId,
			ticket_type_id,
			full_name,
			email,
			phone: phone ?? undefined,
			custom_field_data: Object.keys(customData).length > 0 ? customData : undefined,
			status: 'confirmed',
			check_in_code,
			payment_reference: freeReference,
			base_price: basePrice,
			discount_code_id: discountData.discount_code_id,
			discount_code: discountData.discount_code,
			discount_type: discountData.discount_type,
			discount_value: discountData.discount_value,
			discount_amount: discountData.discount_amount,
			final_amount: finalAmount,
			payment_amount: finalAmount
		});

		if (discountCodeInput && freeReference) {
			await finalizeEventDiscountUsage(supabase, {
				paymentReference: freeReference,
				registrationId: registration.id,
				paidAmount: finalAmount
			});
		}

		// Update sold count atomically
		await supabase.rpc('increment_ticket_sold_count', { p_ticket_type_id: ticket_type_id });

		// Send confirmation email
		const { data: event } = await supabase.from('events').select('*').eq('id', eventId).single();
		if (event) {
			await sendRegistrationConfirmation({
				attendeeName: full_name,
				attendeeEmail: email,
				eventTitle: event.title,
				eventDate: event.event_date,
				eventTime: event.event_time,
				eventEndTime: event.event_end_time,
				venueName: event.venue_name ?? undefined,
				venueAddress: event.venue_address ?? undefined,
				ticketTypeName: ticketType.name,
				ticketPrice: finalAmount,
				checkInCode: check_in_code,
				themeColour: event.theme_colour,
				eventId: event.id
			});
		}

		// Generate QR code for success screen display
		const qrCodeDataUrl = await generateCheckInQR(check_in_code, eventId);

		return {
			success: true,
			registration,
			qrCode: qrCodeDataUrl,
			pricing: {
				baseAmount: basePrice,
				discountAmount: discountData.discount_amount,
				finalAmount,
				discountCode: discountData.discount_code
			}
		};
	}
};
