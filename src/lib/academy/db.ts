import type { SupabaseClient } from '@supabase/supabase-js';
import type { AcademyCourse, AcademyStudent, AcademyEnrollment, AcademyPayment } from '$lib/academy/types';

const STUDENT_ID_PREFIX = 'SA';
const TABLE_COURSES = 'academy_courses';
const TABLE_STUDENTS = 'academy_students';
const TABLE_ENROLLMENTS = 'academy_enrollments';
const TABLE_PAYMENTS = 'academy_payments';
const TABLE_ACTIVITY = 'academy_activity_log';

export async function getCourses(supabase: SupabaseClient, options?: { activeOnly?: boolean }) {
	const q = supabase.from(TABLE_COURSES).select('*').order('name');
	if (options?.activeOnly) q.eq('active', true);
	const { data, error } = await q;
	if (error) throw error;
	return (data ?? []) as AcademyCourse[];
}

export async function getCourseById(supabase: SupabaseClient, id: string) {
	const { data, error } = await supabase.from(TABLE_COURSES).select('*').eq('id', id).single();
	if (error) throw error;
	return data as AcademyCourse;
}

export async function createCourse(supabase: SupabaseClient, row: Partial<AcademyCourse>) {
	const { data, error } = await supabase.from(TABLE_COURSES).insert(row).select().single();
	if (error) throw error;
	return data as AcademyCourse;
}

export async function updateCourse(supabase: SupabaseClient, id: string, row: Partial<AcademyCourse>) {
	const { data, error } = await supabase.from(TABLE_COURSES).update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().single();
	if (error) throw error;
	return data as AcademyCourse;
}

export async function getStudents(supabase: SupabaseClient, opts?: { search?: string; courseId?: string; status?: string; archived?: boolean; limit?: number; offset?: number }) {
	let q = supabase.from(TABLE_STUDENTS).select('*', { count: 'exact' }).order('registered_at', { ascending: false });
	if (opts?.archived === false) q = q.eq('archived', false);
	if (opts?.status) q = q.eq('status', opts.status);
	if (opts?.search) {
		q = q.or(`full_name.ilike.%${opts.search}%,email.ilike.%${opts.search}%,student_id.ilike.%${opts.search}%`);
	}
	if (opts?.courseId) {
		const { data: ids } = await supabase.from(TABLE_ENROLLMENTS).select('student_id').eq('course_id', opts.courseId);
		const list = [...new Set((ids ?? []).map((r: { student_id: string }) => r.student_id))];
		if (list.length === 0) return { data: [], total: 0 };
		q = q.in('id', list);
	}
	const limit = opts?.limit ?? 50;
	const offset = opts?.offset ?? 0;
	q = q.range(offset, offset + limit - 1);
	const { data, error, count } = await q;
	if (error) throw error;
	return { data: (data ?? []) as AcademyStudent[], total: count ?? 0 };
}

export async function getStudentById(supabase: SupabaseClient, id: string) {
	const { data, error } = await supabase.from(TABLE_STUDENTS).select('*').eq('id', id).single();
	if (error) throw error;
	return data as AcademyStudent;
}

export async function getStudentByStudentId(supabase: SupabaseClient, studentId: string) {
	const { data, error } = await supabase.from(TABLE_STUDENTS).select('*').eq('student_id', studentId).eq('archived', false).maybeSingle();
	if (error) throw error;
	return data as AcademyStudent | null;
}

export async function createStudent(supabase: SupabaseClient, row: Omit<AcademyStudent, 'id' | 'student_id' | 'registered_at' | 'created_at'> & { student_id?: string }) {
	const student_id = row.student_id ?? (await generateStudentId(supabase));
	const insert: Record<string, unknown> = {
		student_id,
		full_name: row.full_name,
		email: row.email,
		phone: row.phone ?? null,
		profile_image_url: row.profile_image_url ?? null,
		status: row.status ?? 'active',
		archived: row.archived ?? false
	};
	const { data, error } = await supabase.from(TABLE_STUDENTS).insert(insert).select().single();
	if (error) throw error;
	return data as AcademyStudent;
}

async function generateStudentId(supabase: SupabaseClient): Promise<string> {
	const { data } = await supabase.from(TABLE_STUDENTS).select('student_id').order('registered_at', { ascending: false }).limit(1).maybeSingle();
	const last = (data as { student_id?: string } | null)?.student_id;
	let num = 1;
	if (last && last.startsWith(STUDENT_ID_PREFIX)) {
		const n = parseInt(last.slice(STUDENT_ID_PREFIX.length), 10);
		if (!Number.isNaN(n)) num = n + 1;
	}
	return `${STUDENT_ID_PREFIX}${String(num).padStart(5, '0')}`;
}

export async function updateStudent(supabase: SupabaseClient, id: string, row: Partial<AcademyStudent>) {
	const { data, error } = await supabase.from(TABLE_STUDENTS).update(row).eq('id', id).select().single();
	if (error) throw error;
	return data as AcademyStudent;
}

export async function getEnrollmentsByStudent(supabase: SupabaseClient, studentId: string) {
	const { data, error } = await supabase
		.from(TABLE_ENROLLMENTS)
		.select('*, academy_courses(*)')
		.eq('student_id', studentId)
		.order('created_at', { ascending: false });
	if (error) throw error;
	return (data ?? []) as (AcademyEnrollment & { academy_courses: AcademyCourse | null })[];
}

export async function getPaymentsByStudent(supabase: SupabaseClient, studentId: string) {
	const { data, error } = await supabase.from(TABLE_PAYMENTS).select('*').eq('student_id', studentId).order('created_at', { ascending: false });
	if (error) throw error;
	return (data ?? []) as AcademyPayment[];
}

export async function createEnrollment(supabase: SupabaseClient, row: Partial<AcademyEnrollment>) {
	const { data, error } = await supabase.from(TABLE_ENROLLMENTS).insert(row).select().single();
	if (error) throw error;
	return data as AcademyEnrollment;
}

export async function updateEnrollment(supabase: SupabaseClient, id: string, row: Partial<AcademyEnrollment>) {
	const { data, error } = await supabase.from(TABLE_ENROLLMENTS).update({ ...row, updated_at: new Date().toISOString() }).eq('id', id).select().single();
	if (error) throw error;
	return data as AcademyEnrollment;
}

export async function createPayment(supabase: SupabaseClient, row: Partial<AcademyPayment>) {
	const { data, error } = await supabase.from(TABLE_PAYMENTS).insert(row).select().single();
	if (error) throw error;
	return data as AcademyPayment;
}

export async function logActivity(supabase: SupabaseClient, payload: { action_type: string; entity_type?: string; entity_id?: string; details?: Record<string, unknown> }) {
	await supabase.from(TABLE_ACTIVITY).insert(payload);
}

export async function getActivityLog(supabase: SupabaseClient, limit = 50) {
	const { data, error } = await supabase.from(TABLE_ACTIVITY).select('*').order('created_at', { ascending: false }).limit(limit);
	if (error) throw error;
	return (data ?? []) as { id: string; action_type: string; entity_type: string | null; entity_id: string | null; details: unknown; created_at: string | null }[];
}

export async function validateApiKey(supabase: SupabaseClient, rawKey: string): Promise<boolean> {
	// In production, store hashed key and compare with crypto.timingSafeEqual
	const prefix = rawKey.slice(0, 8);
	const { data } = await supabase.from('academy_api_keys').select('id').eq('key_prefix', prefix).eq('active', true).maybeSingle();
	return !!data;
}

export async function getApiKeyByPrefix(supabase: SupabaseClient, prefix: string) {
	const { data } = await supabase.from('academy_api_keys').select('*').eq('key_prefix', prefix).eq('active', true).maybeSingle();
	return data;
}
