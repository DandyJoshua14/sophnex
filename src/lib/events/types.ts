export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

export interface Event {
	id: string;
	title: string;
	description: string | null;
	event_date: string;
	event_time: string;
	event_end_time: string | null;
	venue_name: string | null;
	venue_address: string | null;
	flyer_url: string | null;
	theme_colour: string;
	status: EventStatus;
	capacity: number | null;
	waitlist_enabled: boolean;
	created_by: string | null;
	created_at: string | null;
	updated_at: string | null;
}

export interface EventTicketType {
	id: string;
	event_id: string;
	name: string;
	price: number;
	capacity: number | null;
	sold_count: number;
	sort_order: number;
	active: boolean;
	created_at: string | null;
}

export type EventDiscountType = 'percentage' | 'fixed';

export interface EventDiscountCode {
	id: string;
	event_id: string;
	code: string;
	description: string | null;
	discount_type: EventDiscountType;
	discount_value: number;
	max_uses: number | null;
	per_email_limit: number | null;
	starts_at: string | null;
	ends_at: string | null;
	active: boolean;
	applicable_ticket_type_ids: string[] | null;
	created_at: string | null;
	updated_at: string | null;
}

export type CustomFieldType = 'text' | 'email' | 'phone' | 'number' | 'select' | 'checkbox' | 'textarea';

export interface EventCustomField {
	id: string;
	event_id: string;
	label: string;
	field_type: CustomFieldType;
	options: string[] | null;
	required: boolean;
	sort_order: number;
	created_at: string | null;
}

export type RegistrationStatus = 'pending' | 'confirmed' | 'cancelled' | 'waitlisted';

export interface EventRegistration {
	id: string;
	event_id: string;
	ticket_type_id: string;
	full_name: string;
	email: string;
	phone: string | null;
	custom_field_data: Record<string, unknown> | null;
	status: RegistrationStatus;
	payment_reference: string | null;
	base_price: number | null;
	discount_code_id: string | null;
	discount_code: string | null;
	discount_type: EventDiscountType | null;
	discount_value: number | null;
	discount_amount: number | null;
	final_amount: number | null;
	payment_amount: number | null;
	payment_channel: string | null;
	check_in_code: string;
	created_at: string | null;
	updated_at: string | null;
	ticket_type?: EventTicketType;
}

export interface EventCheckin {
	id: string;
	registration_id: string;
	checked_in_at: string;
	checked_in_by: string | null;
}

export interface EventWithStats extends Event {
	ticket_types?: EventTicketType[];
	custom_fields?: EventCustomField[];
	discount_codes?: EventDiscountCode[];
	registration_count?: number;
	checked_in_count?: number;
}
