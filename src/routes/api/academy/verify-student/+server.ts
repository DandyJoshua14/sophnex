import { createClient } from '$lib/supabase/server';
import { getStudentByStudentId } from '$lib/academy/db';
import { isAcademyUser } from '$lib/academy/types';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, event }) => {
	const email = event.locals.user?.email?.toLowerCase();
	if (!event.locals.user || !isAcademyUser(email)) return json({ error: 'Unauthorized' }, { status: 401 });
	const student_id = url.searchParams.get('student_id')?.trim();
	if (!student_id) return json({ error: 'student_id required' }, { status: 400 });
	const supabase = createClient(event);
	const student = await getStudentByStudentId(supabase, student_id);
	if (!student) return json({ error: 'Student not found or archived' }, { status: 404 });
	return json({
		student_id: student.student_id,
		full_name: student.full_name,
		email: student.email,
		status: student.status
	});
};
