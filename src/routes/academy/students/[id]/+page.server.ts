import { createClient } from '$lib/supabase/server';
import { getStudentById, getEnrollmentsByStudent, getPaymentsByStudent } from '$lib/academy/db';
import { generateQRDataUrl } from '$lib/academy/qr';
import { error } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const id = event.params.id;
	if (!id) throw error(400, 'Student ID is required');
	const [student, enrollments, payments] = await Promise.all([
		getStudentById(supabase, id),
		getEnrollmentsByStudent(supabase, id),
		getPaymentsByStudent(supabase, id)
	]);
	if (!student) throw error(404, 'Student not found');
	const qrDataUrl = await generateQRDataUrl(student.student_id, { size: 200 });
	let profileImageUrl: string | null = null;
	if (student.profile_image_url) {
		const { data: signed } = await supabase.storage.from('academy-students').createSignedUrl(student.profile_image_url, 3600);
		profileImageUrl = signed?.signedUrl ?? null;
	}
	return {
		student,
		enrollments,
		payments,
		qrDataUrl,
		profileImageUrl
	};
}
