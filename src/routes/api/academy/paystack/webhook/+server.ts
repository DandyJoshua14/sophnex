import { createAdminClient } from '$lib/supabase/server';
import {
	createStudent,
	createEnrollment,
	createPayment,
	logActivity,
	getCourseById
} from '$lib/academy/db';
import { generateQRDataUrl } from '$lib/academy/qr';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const PAYSTACK_SECRET = import.meta.env.PAYSTACK_SECRET_KEY ?? '';

export const POST: RequestHandler = async ({ request }) => {
	if (request.headers.get('content-type')?.includes('application/json') === false) {
		return json({ received: true }, { status: 200 });
	}
	let body: { event?: string; data?: { reference?: string; id?: number } };
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}
	if (body.event !== 'charge.success' || !body.data?.reference) {
		return json({ received: true }, { status: 200 });
	}

	const reference = body.data.reference;
	const supabase = createAdminClient();

	let draftId: string | null = null;
	if (PAYSTACK_SECRET) {
		const res = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
			headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` }
		});
		if (!res.ok) return json({ error: 'Verification failed' }, { status: 400 });
		const verify = (await res.json()) as { data?: { status?: string; amount?: number; metadata?: { draft_id?: string } } };
		if (verify.data?.status !== 'success') return json({ error: 'Transaction not successful' }, { status: 400 });
		draftId = verify.data?.metadata?.draft_id ?? null;
	}

	const { data: draft } = draftId
		? await supabase.from('academy_registration_drafts').select('*').eq('id', draftId).maybeSingle()
		: await supabase.from('academy_registration_drafts').select('*').eq('paystack_reference', reference).maybeSingle();

	if (!draft) {
		return json({ error: 'Draft not found for this reference' }, { status: 400 });
	}

	const courseId = draft.course_id as string;
	const course = await getCourseById(supabase, courseId);
	const amount = Number(course?.price ?? 0);

	const student = await createStudent(supabase, {
		full_name: draft.full_name as string,
		email: draft.email as string,
		phone: (draft.phone as string) || null,
		profile_image_url: (draft.profile_image_path as string) ?? null,
		status: 'active',
		archived: false
	});

	const enrollment = await createEnrollment(supabase, {
		student_id: student.id,
		course_id: courseId,
		start_date: new Date().toISOString().slice(0, 10),
		enrollment_status: 'active',
		payment_status: 'paid'
	});

	await createPayment(supabase, {
		enrollment_id: enrollment.id,
		student_id: student.id,
		amount,
		currency: 'NGN',
		source: 'paystack',
		reference,
		paystack_reference: reference
	});

	await logActivity(supabase, {
		action_type: 'registration_completed',
		entity_type: 'student',
		entity_id: student.id,
		details: { student_id: student.student_id, reference, enrollment_id: enrollment.id }
	});

	return json({ received: true, student_id: student.student_id }, { status: 200 });
};
