/** Academy course */
export interface AcademyCourse {
	id: string;
	name: string;
	description: string | null;
	duration: string | null;
	price: number;
	active: boolean;
	created_at: string | null;
	updated_at: string | null;
}

/** Academy student status */
export type AcademyStudentStatus = 'active' | 'graduated' | 'suspended';

/** Academy student (matches public.academy_students) */
export interface AcademyStudent {
	id: string;
	student_id: string;
	full_name: string;
	email: string;
	phone: string | null;
	profile_image_url: string | null;
	status: AcademyStudentStatus;
	archived: boolean;
	registered_at: string | null;
	created_at: string | null;
}

/** Enrollment status */
export type AcademyEnrollmentStatus = 'active' | 'completed' | 'cancelled' | 'suspended';

/** Payment status */
export type AcademyPaymentStatus = 'pending' | 'paid' | 'partial' | 'refunded';

/** Academy enrollment */
export interface AcademyEnrollment {
	id: string;
	student_id: string;
	course_id: string;
	start_date: string | null;
	end_date: string | null;
	enrollment_status: AcademyEnrollmentStatus;
	payment_status: AcademyPaymentStatus;
	created_at: string | null;
	updated_at: string | null;
	course?: AcademyCourse;
	student?: AcademyStudent;
}

/** Payment source */
export type AcademyPaymentSource = 'paystack' | 'manual' | 'external';

/** Academy payment */
export interface AcademyPayment {
	id: string;
	enrollment_id: string | null;
	student_id: string | null;
	amount: number;
	currency: string;
	source: AcademyPaymentSource;
	reference: string | null;
	paystack_reference: string | null;
	external_metadata: Record<string, unknown> | null;
	created_at: string | null;
}

/** Activity log entry */
export interface AcademyActivityLog {
	id: string;
	action_type: string;
	entity_type: string | null;
	entity_id: string | null;
	details: Record<string, unknown> | null;
	created_at: string | null;
}

/** Role by email */
export const BUSINESS_EMAIL = 'sophnexsolutions@gmail.com';
export const ACADEMY_EMAIL = 'admin@bigstacktech.com';
/** Can access both business and academy dashboards */
export const DUAL_ACCESS_EMAIL = 'admin@sophnexsolutions.com';

export function isBusinessUser(email: string | null | undefined): boolean {
	const e = email?.toLowerCase();
	return e === BUSINESS_EMAIL || e === DUAL_ACCESS_EMAIL;
}

export function isAcademyUser(email: string | null | undefined): boolean {
	const e = email?.toLowerCase();
	return e === ACADEMY_EMAIL || e === DUAL_ACCESS_EMAIL;
}
