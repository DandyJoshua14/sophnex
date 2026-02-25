import { createAdminClient } from '$lib/supabase/server';
import { createStudent, createEnrollment, createPayment, logActivity, validateApiKey } from '$lib/academy/db';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const API_KEY_HEADER = 'x-api-key';

export const POST: RequestHandler = async ({ request }) => {
	const apiKey = request.headers.get(API_KEY_HEADER) ?? '';
	if (!apiKey) return json({ error: 'Missing API key' }, { status: 401 });

	const supabase = createAdminClient();
	const valid = await validateApiKey(supabase, apiKey);
	if (!valid) return json({ error: 'Invalid API key' }, { status: 401 });

	let body: { full_name: string; email: string; phone?: string; course_id: string; amount?: number; reference?: string };
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}
	const { full_name, email, course_id } = body;
	const phone = body.phone ?? null;
	if (!full_name?.trim() || !email?.trim() || !course_id) {
		return json({ error: 'full_name, email, and course_id are required' }, { status: 400 });
	}

	const { data: course } = await supabase.from('academy_courses').select('id, price').eq('id', course_id).single();
	if (!course) return json({ error: 'Invalid course_id' }, { status: 400 });
	const amount = Number(body.amount ?? course.price ?? 0);

	const student = await createStudent(supabase, {
		full_name: full_name.trim(),
		email: email.trim(),
		phone: phone?.trim() || null,
		profile_image_url: null,
		status: 'active',
		archived: false
	});

	const enrollment = await createEnrollment(supabase, {
		student_id: student.id,
		course_id: course_id,
		start_date: new Date().toISOString().slice(0, 10),
		enrollment_status: 'active',
		payment_status: amount > 0 ? 'paid' : 'pending'
	});

	if (amount > 0) {
		await createPayment(supabase, {
			enrollment_id: enrollment.id,
			student_id: student.id,
			amount,
			currency: 'NGN',
			source: 'external',
			reference: body.reference ?? null,
			external_metadata: { api: 'external-register' }
		});
	}

	await logActivity(supabase, {
		action_type: 'external_registration',
		entity_type: 'student',
		entity_id: student.id,
		details: { student_id: student.student_id, course_id, amount }
	});

	return json({ student_id: student.student_id, id: student.id, enrollment_id: enrollment.id }, { status: 201 });
};
