import type { SupabaseClient } from '@supabase/supabase-js';
import type { Event, EventTicketType, EventCustomField, EventRegistration, EventCheckin, EventWithStats, EventDiscountCode, EventDiscountType } from './types';

const TABLE_EVENTS = 'events';
const TABLE_TICKET_TYPES = 'event_ticket_types';
const TABLE_CUSTOM_FIELDS = 'event_custom_fields';
const TABLE_DISCOUNT_CODES = 'event_discount_codes';
const TABLE_REGISTRATIONS = 'event_registrations';
const TABLE_CHECKINS = 'event_checkins';

// ─── Events ──────────────────────────────────────────────

export async function getEvents(supabase: SupabaseClient, opts?: { status?: string; search?: string; limit?: number; offset?: number }) {
	let q = supabase.from(TABLE_EVENTS).select('*', { count: 'exact' }).order('event_date', { ascending: false });
	if (opts?.status) q = q.eq('status', opts.status);
	if (opts?.search) q = q.ilike('title', `%${opts.search}%`);
	const limit = opts?.limit ?? 50;
	const offset = opts?.offset ?? 0;
	q = q.range(offset, offset + limit - 1);
	const { data, error, count } = await q;
	if (error) throw error;
	return { data: (data ?? []) as Event[], total: count ?? 0 };
}

export async function getEventById(supabase: SupabaseClient, id: string) {
	const { data, error } = await supabase.from(TABLE_EVENTS).select('*').eq('id', id).single();
	if (error) throw error;
	return data as Event;
}

export async function getEventWithDetails(supabase: SupabaseClient, id: string) {
	const [eventResult, ticketTypesResult, customFieldsResult, discountCodesResult, regCountResult] = await Promise.all([
		supabase.from(TABLE_EVENTS).select('*').eq('id', id).single(),
		supabase.from(TABLE_TICKET_TYPES).select('*').eq('event_id', id).order('sort_order'),
		supabase.from(TABLE_CUSTOM_FIELDS).select('*').eq('event_id', id).order('sort_order'),
		supabase.from(TABLE_DISCOUNT_CODES).select('*').eq('event_id', id).order('created_at', { ascending: false }),
		supabase.from(TABLE_REGISTRATIONS).select('id', { count: 'exact', head: true }).eq('event_id', id).eq('status', 'confirmed')
	]);
	if (eventResult.error) throw eventResult.error;
	const event = eventResult.data as Event;
	const ticketTypes = (ticketTypesResult.data ?? []) as EventTicketType[];
	const customFields = (customFieldsResult.data ?? []) as EventCustomField[];
	const discountCodes = (discountCodesResult.data ?? []) as EventDiscountCode[];
	const registrationCount = regCountResult.count ?? 0;

	let checkedInCount = 0;
	if (registrationCount > 0) {
		const regIds = (
			await supabase.from(TABLE_REGISTRATIONS).select('id').eq('event_id', id).eq('status', 'confirmed')
		).data?.map((r: { id: string }) => r.id) ?? [];
		if (regIds.length > 0) {
			const { count } = await supabase.from(TABLE_CHECKINS).select('id', { count: 'exact', head: true }).in('registration_id', regIds);
			checkedInCount = count ?? 0;
		}
	}

	return { ...event, ticket_types: ticketTypes, custom_fields: customFields, discount_codes: discountCodes, registration_count: registrationCount, checked_in_count: checkedInCount } as EventWithStats;
}

export async function createEvent(supabase: SupabaseClient, row: Partial<Event>) {
	const { data, error } = await supabase.from(TABLE_EVENTS).insert(row).select().single();
	if (error) throw error;
	return data as Event;
}

export async function updateEvent(supabase: SupabaseClient, id: string, row: Partial<Event>) {
	const { data, error } = await supabase.from(TABLE_EVENTS).update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().single();
	if (error) throw error;
	return data as Event;
}

export async function deleteEvent(supabase: SupabaseClient, id: string) {
	const { error } = await supabase.from(TABLE_EVENTS).delete().eq('id', id);
	if (error) throw error;
}

// ─── Ticket Types ────────────────────────────────────────

export async function getTicketTypes(supabase: SupabaseClient, eventId: string) {
	const { data, error } = await supabase.from(TABLE_TICKET_TYPES).select('*').eq('event_id', eventId).order('sort_order');
	if (error) throw error;
	return (data ?? []) as EventTicketType[];
}

export async function createTicketType(supabase: SupabaseClient, row: Partial<EventTicketType>) {
	const { data, error } = await supabase.from(TABLE_TICKET_TYPES).insert(row).select().single();
	if (error) throw error;
	return data as EventTicketType;
}

export async function updateTicketType(supabase: SupabaseClient, id: string, row: Partial<EventTicketType>) {
	const { data, error } = await supabase.from(TABLE_TICKET_TYPES).update(row).eq('id', id).select().single();
	if (error) throw error;
	return data as EventTicketType;
}

export async function deleteTicketType(supabase: SupabaseClient, id: string) {
	const { error } = await supabase.from(TABLE_TICKET_TYPES).delete().eq('id', id);
	if (error) throw error;
}

// ─── Custom Fields ───────────────────────────────────────

export async function getCustomFields(supabase: SupabaseClient, eventId: string) {
	const { data, error } = await supabase.from(TABLE_CUSTOM_FIELDS).select('*').eq('event_id', eventId).order('sort_order');
	if (error) throw error;
	return (data ?? []) as EventCustomField[];
}

export async function createCustomField(supabase: SupabaseClient, row: Partial<EventCustomField>) {
	const { data, error } = await supabase.from(TABLE_CUSTOM_FIELDS).insert(row).select().single();
	if (error) throw error;
	return data as EventCustomField;
}

// ─── Discount Codes ───────────────────────────────────────

export async function getDiscountCodes(supabase: SupabaseClient, eventId: string) {
	const { data, error } = await supabase.from(TABLE_DISCOUNT_CODES).select('*').eq('event_id', eventId).order('created_at', { ascending: false });
	if (error) throw error;
	return (data ?? []) as EventDiscountCode[];
}

export async function deleteCustomField(supabase: SupabaseClient, id: string) {
	const { error } = await supabase.from(TABLE_CUSTOM_FIELDS).delete().eq('id', id);
	if (error) throw error;
}

// ─── Registrations ───────────────────────────────────────

export async function getRegistrations(supabase: SupabaseClient, eventId: string, opts?: { status?: string; search?: string; limit?: number; offset?: number }) {
	let q = supabase
		.from(TABLE_REGISTRATIONS)
		.select('*, event_ticket_types(name, price)', { count: 'exact' })
		.eq('event_id', eventId)
		.order('created_at', { ascending: false });
	if (opts?.status) q = q.eq('status', opts.status);
	if (opts?.search) q = q.or(`full_name.ilike.%${opts.search}%,email.ilike.%${opts.search}%`);
	const limit = opts?.limit ?? 50;
	const offset = opts?.offset ?? 0;
	q = q.range(offset, offset + limit - 1);
	const { data, error, count } = await q;
	if (error) throw error;
	return { data: (data ?? []) as (EventRegistration & { event_ticket_types: { name: string; price: number } | null })[], total: count ?? 0 };
}

export async function getRegistrationByCode(supabase: SupabaseClient, code: string) {
	const { data, error } = await supabase
		.from(TABLE_REGISTRATIONS)
		.select('*, event_ticket_types(name, price), events(title, event_date, event_time, venue_name, venue_address, theme_colour)')
		.eq('check_in_code', code)
		.single();
	if (error) throw error;
	return data as EventRegistration & { event_ticket_types: { name: string; price: number } | null; events: { title: string; event_date: string; event_time: string; venue_name: string | null; venue_address: string | null; theme_colour: string } | null };
}

export async function createRegistration(supabase: SupabaseClient, row: {
	event_id: string;
	ticket_type_id: string;
	full_name: string;
	email: string;
	phone?: string;
	custom_field_data?: Record<string, unknown>;
	status?: string;
	payment_reference?: string;
	check_in_code: string;
	base_price?: number;
	discount_code_id?: string | null;
	discount_code?: string | null;
	discount_type?: EventDiscountType | null;
	discount_value?: number | null;
	discount_amount?: number;
	final_amount?: number;
	payment_amount?: number | null;
	payment_channel?: string | null;
}) {
	const { data, error } = await supabase.from(TABLE_REGISTRATIONS).insert(row).select().single();
	if (error) throw error;
	return data as EventRegistration;
}

export async function updateRegistration(supabase: SupabaseClient, id: string, row: Partial<EventRegistration>) {
	const { data, error } = await supabase.from(TABLE_REGISTRATIONS).update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().single();
	if (error) throw error;
	return data as EventRegistration;
}

export async function getRegistrationByEmailAndEvent(supabase: SupabaseClient, eventId: string, email: string) {
	const { data } = await supabase.from(TABLE_REGISTRATIONS).select('*').eq('event_id', eventId).eq('email', email).neq('status', 'cancelled').maybeSingle();
	return data as EventRegistration | null;
}

export async function getRegistrationCountForTicketType(supabase: SupabaseClient, ticketTypeId: string) {
	const { count } = await supabase.from(TABLE_REGISTRATIONS).select('id', { count: 'exact', head: true }).eq('ticket_type_id', ticketTypeId).in('status', ['confirmed', 'pending']);
	return count ?? 0;
}

// ─── Check-ins ───────────────────────────────────────────

export async function checkInAttendee(supabase: SupabaseClient, registrationId: string, checkedInBy?: string) {
	const existing = await supabase.from(TABLE_CHECKINS).select('id').eq('registration_id', registrationId).maybeSingle();
	if (existing.data) return { alreadyCheckedIn: true };

	const { data, error } = await supabase.from(TABLE_CHECKINS).insert({ registration_id: registrationId, checked_in_by: checkedInBy ?? null }).select().single();
	if (error) throw error;
	return { alreadyCheckedIn: false, checkin: data as EventCheckin };
}

export async function getCheckinsForEvent(supabase: SupabaseClient, eventId: string) {
	const { data, error } = await supabase
		.from(TABLE_CHECKINS)
		.select('*, event_registrations(full_name, email, check_in_code)')
		.in('registration_id', (
			await supabase.from(TABLE_REGISTRATIONS).select('id').eq('event_id', eventId)
		).data?.map((r: { id: string }) => r.id) ?? [])
		.order('checked_in_at', { ascending: false });
	if (error) throw error;
	return (data ?? []) as (EventCheckin & { event_registrations: { full_name: string; email: string; check_in_code: string } | null })[];
}

// ─── Storage ─────────────────────────────────────────────

export async function uploadFlyer(supabase: SupabaseClient, eventId: string, file: File) {
	const ext = file.name.split('.').pop() ?? 'jpg';
	const path = `events/${eventId}.${ext}`;
	const { error } = await supabase.storage.from('event-flyers').upload(path, file, { upsert: true });
	if (error) throw error;
	const { data: urlData } = supabase.storage.from('event-flyers').getPublicUrl(path);
	return urlData.publicUrl;
}

export async function getFlyerSignedUrl(supabase: SupabaseClient, flyerPath: string): Promise<string | null> {
	if (!flyerPath) return null;
	const { data, error } = await supabase.storage.from('event-flyers').createSignedUrl(flyerPath, 3600);
	if (error) {
		console.error('Signed URL error:', error);
		return null;
	}
	return data.signedUrl;
}

export async function resolveFlyerUrl(supabase: SupabaseClient, event: { flyer_url: string | null }): Promise<string | null> {
	if (!event.flyer_url) return null;
	if (event.flyer_url.startsWith('http')) return event.flyer_url;
	return getFlyerSignedUrl(supabase, event.flyer_url);
}

export async function resolveEventsFlyers<T extends { flyer_url: string | null }>(supabase: SupabaseClient, events: T[]): Promise<T[]> {
	return Promise.all(
		events.map(async (e) => ({
			...e,
			flyer_url: await resolveFlyerUrl(supabase, e)
		}))
	);
}

export interface DiscountReservationResult {
	ok: boolean;
	error: string | null;
	discount_code_id: string | null;
	discount_code: string | null;
	discount_type: EventDiscountType | null;
	discount_value: number | null;
	discount_amount: number | null;
	final_amount: number | null;
}

export async function reserveEventDiscountCode(
	supabase: SupabaseClient,
	params: {
		eventId: string;
		ticketTypeId: string;
		email: string;
		discountCode: string;
		originalAmount: number;
		paymentReference: string;
	}
) {
	const { data, error } = await supabase.rpc('reserve_event_discount_code', {
		p_event_id: params.eventId,
		p_ticket_type_id: params.ticketTypeId,
		p_email: params.email,
		p_discount_code: params.discountCode,
		p_original_amount: params.originalAmount,
		p_payment_reference: params.paymentReference
	});
	if (error) throw error;
	const row = (data?.[0] ?? null) as DiscountReservationResult | null;
	if (!row) {
		return {
			ok: true,
			error: null,
			discount_code_id: null,
			discount_code: null,
			discount_type: null,
			discount_value: null,
			discount_amount: 0,
			final_amount: params.originalAmount
		} as DiscountReservationResult;
	}
	return row;
}

export async function releaseEventDiscountReservation(supabase: SupabaseClient, paymentReference: string) {
	const { error } = await supabase.rpc('release_event_discount_reservation', {
		p_payment_reference: paymentReference
	});
	if (error) throw error;
}

export async function finalizeEventDiscountUsage(
	supabase: SupabaseClient,
	params: { paymentReference: string; registrationId: string; paidAmount: number | null }
) {
	const { data, error } = await supabase.rpc('finalize_event_discount_usage', {
		p_payment_reference: params.paymentReference,
		p_registration_id: params.registrationId,
		p_paid_amount: params.paidAmount
	});
	if (error) throw error;
	return (data ?? []) as { discount_code: string; discount_amount: number; final_amount: number }[];
}

// ─── Helpers ─────────────────────────────────────────────

export function generateCheckInCode(): string {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	let code = '';
	for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
	return code;
}
