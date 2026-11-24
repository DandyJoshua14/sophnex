import { fail, redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { sendEventReminder, sendRegistrationConfirmation } from '$lib/events/email';
import { checkInAttendee, getEventWithDetails, getRegistrations, getCheckinsForEvent, resolveFlyerUrl } from '$lib/events/db';
import { error } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ params }) => {
	const supabase = createAdminClient();
	try {
		const event = await getEventWithDetails(supabase, params.id);
		const flyerUrl = await resolveFlyerUrl(supabase, event);
		const { data: registrations, total: regTotal } = await getRegistrations(supabase, params.id, { limit: 100 });
		const checkins = await getCheckinsForEvent(supabase, params.id);
		const publicUrl = `/event/${params.id}`;
		const discountCodes = event.discount_codes ?? [];

		// Ticket breakdown
		const ticketBreakdown = await Promise.all(
			(event.ticket_types ?? []).map(async (tt) => {
				const { count: pendingCount } = await supabase
					.from('event_registrations')
					.select('id', { count: 'exact', head: true })
					.eq('ticket_type_id', tt.id)
					.eq('status', 'pending');
				const { count: waitlistedCount } = await supabase
					.from('event_registrations')
					.select('id', { count: 'exact', head: true })
					.eq('ticket_type_id', tt.id)
					.eq('status', 'waitlisted');
				return {
					...tt,
					pending_count: pendingCount ?? 0,
					waitlisted_count: waitlistedCount ?? 0,
					remaining: tt.capacity ? tt.capacity - tt.sold_count : null
				};
			})
		);

		// Revenue
		const { data: paidRegs } = await supabase
			.from('event_registrations')
			.select('payment_amount, final_amount, event_ticket_types(price)')
			.eq('event_id', params.id)
			.eq('status', 'confirmed');
		const revenue = (paidRegs ?? []).reduce((sum, r) => {
			const ticketPrice = Array.isArray(r.event_ticket_types)
				? (r.event_ticket_types[0] as { price: number } | undefined)?.price ?? 0
				: (r.event_ticket_types as { price: number } | null)?.price ?? 0;
			const amount = r.payment_amount ?? r.final_amount ?? ticketPrice;
			return sum + Number(amount || 0);
		}, 0);

		let discountSummary: Array<{
			id: string;
			code: string;
			active: boolean;
			discount_type: string;
			discount_value: number;
			max_uses: number | null;
			applied_count: number;
			reserved_count: number;
			remaining_uses: number | null;
		}> = [];

		if (discountCodes.length > 0) {
			const codeIds = discountCodes.map((code) => code.id);
			const nowIso = new Date().toISOString();
			const { data: usageRows } = await supabase
				.from('event_discount_code_usages')
				.select('discount_code_id, status, expires_at')
				.in('discount_code_id', codeIds);

			discountSummary = discountCodes.map((code) => {
				const usages = (usageRows ?? []).filter((row) => row.discount_code_id === code.id);
				const appliedCount = usages.filter((row) => row.status === 'applied').length;
				const reservedCount = usages.filter((row) => row.status === 'reserved' && (!row.expires_at || row.expires_at > nowIso)).length;
				const liveUsage = appliedCount + reservedCount;
				const remainingUses = code.max_uses ? Math.max(code.max_uses - liveUsage, 0) : null;

				return {
					id: code.id,
					code: code.code,
					active: code.active,
					discount_type: code.discount_type,
					discount_value: code.discount_value,
					max_uses: code.max_uses,
					applied_count: appliedCount,
					reserved_count: reservedCount,
					remaining_uses: remainingUses
				};
			});
		}

		return { event: { ...event, flyer_url: flyerUrl }, registrations, regTotal, checkins, publicUrl, ticketBreakdown, revenue, discountSummary };
	} catch (e) {
		throw error(404, 'Event not found');
	}
};

export const actions: Actions = {
	checkin: async ({ request, params }) => {
		const formData = await request.formData();
		const code = formData.get('code') as string;
		if (!code) return fail(400, { checkinError: 'Code is required' });

		const supabase = createAdminClient();
		const { data: reg } = await supabase
			.from('event_registrations')
			.select('id, status')
			.eq('check_in_code', code.toUpperCase())
			.eq('event_id', params.id)
			.maybeSingle();

		if (!reg) return fail(400, { checkinError: 'Registration not found' });
		if (reg.status === 'cancelled') return fail(400, { checkinError: 'This registration is cancelled' });

		const result = await checkInAttendee(supabase, reg.id);
		if (result.alreadyCheckedIn) return fail(400, { checkinError: 'Already checked in' });
		return { checkinSuccess: true };
	},

	toggleStatus: async ({ request, params }) => {
		const formData = await request.formData();
		const eventId = params.id;
		const newStatus = formData.get('status') as string;
		const supabase = createAdminClient();
		await supabase.from('events').update({ status: newStatus, updated_at: new Date().toISOString() }).eq('id', eventId);
		return { statusUpdated: true };
	},

	sendReminders: async ({ params }) => {
		const supabase = createAdminClient();
		const { data: event } = await supabase.from('events').select('*').eq('id', params.id).single();
		if (!event) return fail(404, { reminderError: 'Event not found' });

		const { data: regs } = await supabase
			.from('event_registrations')
			.select('full_name, email, event_ticket_types(name)')
			.eq('event_id', params.id)
			.eq('status', 'confirmed');

		if (!regs || regs.length === 0) return fail(400, { reminderError: 'No confirmed registrations' });

		let sent = 0;
		for (const reg of regs) {
			const ttName = Array.isArray(reg.event_ticket_types)
				? (reg.event_ticket_types[0] as { name: string } | undefined)?.name
				: (reg.event_ticket_types as { name: string } | null)?.name;
			const result = await sendEventReminder({
				attendeeName: reg.full_name,
				attendeeEmail: reg.email,
				eventTitle: event.title,
				eventDate: event.event_date,
				eventTime: event.event_time,
				venueName: event.venue_name ?? undefined,
				venueAddress: event.venue_address ?? undefined,
				ticketTypeName: ttName ?? 'General',
				ticketPrice: 0,
				themeColour: event.theme_colour,
				eventId: event.id
			});
			if (result.sent) sent++;
		}
		return { reminderSuccess: `Sent ${sent} reminder(s)` };
	},

	checkinById: async ({ request, params }) => {
		const formData = await request.formData();
		const regId = formData.get('reg_id') as string;
		if (!regId) return fail(400, { modalError: 'Registration ID required' });

		const supabase = createAdminClient();
		const { data: reg } = await supabase
			.from('event_registrations')
			.select('id, status')
			.eq('id', regId)
			.eq('event_id', params.id)
			.maybeSingle();

		if (!reg) return fail(400, { modalError: 'Registration not found' });
		if (reg.status === 'cancelled') return fail(400, { modalError: 'This registration is cancelled' });

		const result = await checkInAttendee(supabase, reg.id);
		if (result.alreadyCheckedIn) return fail(400, { modalError: 'Already checked in' });
		return { modalSuccess: 'Checked in successfully', modalAction: 'checkin' };
	},

	cancelRegistration: async ({ request, params }) => {
		const formData = await request.formData();
		const regId = formData.get('reg_id') as string;
		if (!regId) return fail(400, { modalError: 'Registration ID required' });

		const supabase = createAdminClient();
		const { data: reg } = await supabase
			.from('event_registrations')
			.select('id, status, ticket_type_id')
			.eq('id', regId)
			.eq('event_id', params.id)
			.maybeSingle();

		if (!reg) return fail(400, { modalError: 'Registration not found' });
		if (reg.status === 'cancelled') return fail(400, { modalError: 'Already cancelled' });

		await supabase
			.from('event_registrations')
			.update({ status: 'cancelled', updated_at: new Date().toISOString() })
			.eq('id', regId);

		// Decrement sold count
		if (reg.ticket_type_id) {
			await supabase.rpc('decrement_ticket_sold_count', { ticket_id: reg.ticket_type_id });
		}

		return { modalSuccess: 'Registration cancelled', modalAction: 'cancel' };
	},

	sendConfirmation: async ({ request, params }) => {
		const formData = await request.formData();
		const regId = formData.get('reg_id') as string;
		if (!regId) return fail(400, { modalError: 'Registration ID required' });

		const supabase = createAdminClient();
		const { data: reg } = await supabase
			.from('event_registrations')
			.select('full_name, email, check_in_code, event_ticket_types(name, price)')
			.eq('id', regId)
			.eq('event_id', params.id)
			.maybeSingle();

		if (!reg) return fail(400, { modalError: 'Registration not found' });

		const { data: event } = await supabase.from('events').select('*').eq('id', params.id).single();
		if (!event) return fail(404, { modalError: 'Event not found' });

		const ttName = Array.isArray(reg.event_ticket_types)
			? (reg.event_ticket_types[0] as { name: string } | undefined)?.name
			: (reg.event_ticket_types as { name: string } | null)?.name;
		const ttPrice = Array.isArray(reg.event_ticket_types)
			? (reg.event_ticket_types[0] as { price: number } | undefined)?.price ?? 0
			: (reg.event_ticket_types as { price: number } | null)?.price ?? 0;

		const result = await sendRegistrationConfirmation({
			attendeeName: reg.full_name,
			attendeeEmail: reg.email,
			eventTitle: event.title,
			eventDate: event.event_date,
			eventTime: event.event_time,
			eventEndTime: event.event_end_time,
			venueName: event.venue_name ?? null,
			venueAddress: event.venue_address ?? null,
			ticketTypeName: ttName ?? 'General',
			ticketPrice: ttPrice,
			checkInCode: reg.check_in_code,
			themeColour: event.theme_colour,
			eventId: event.id
		});

		if (!result.sent) return fail(500, { modalError: result.error ?? 'Failed to send email' });
		return { modalSuccess: 'Confirmation email sent', modalAction: 'confirm' };
	},

	delete: async ({ params }) => {
		const supabase = createAdminClient();
		await supabase.from('events').delete().eq('id', params.id);
		throw redirect(303, '/dashboard/events');
	}
};
