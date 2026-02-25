import { createClient } from '$lib/supabase/server';
import { getCourses, createStudent, createEnrollment, createPayment, logActivity } from '$lib/academy/db';
import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const courses = await getCourses(supabase, { activeOnly: true });
	return { courses };
}

export const actions = {
	add: async (event: RequestEvent) => {
		const form = await event.request.formData();
		const full_name = String(form.get('full_name') ?? '').trim();
		const email = String(form.get('email') ?? '').trim();
		const phone = (form.get('phone') as string)?.trim() || null;
		const course_id = (form.get('course_id') as string)?.trim();
		const amountPaid = form.get('amount_paid') ? Number(form.get('amount_paid')) : null;
		if (!full_name || !email) return { error: 'Full name and email are required.' };
		if (!course_id) return { error: 'Please select a course.' };
		const supabase = createClient(event);
		const student = await createStudent(supabase, { full_name, email, phone, profile_image_url: null, status: 'active', archived: false });
		const enrollment = await createEnrollment(supabase, {
			student_id: student.id,
			course_id,
			start_date: new Date().toISOString().slice(0, 10),
			enrollment_status: 'active',
			payment_status: amountPaid != null && amountPaid > 0 ? 'paid' : 'pending'
		});
		if (amountPaid != null && amountPaid > 0) {
			await createPayment(supabase, { enrollment_id: enrollment.id, student_id: student.id, amount: amountPaid, currency: 'NGN', source: 'manual', reference: null });
		}
		await logActivity(supabase, { action_type: 'admin_add_student', entity_type: 'student', entity_id: student.id, details: { student_id: student.student_id, course_id } });
		throw redirect(303, '/academy/students/' + student.id);
	}
};
