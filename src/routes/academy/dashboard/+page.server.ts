import { createClient } from '$lib/supabase/server';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);

	const [
		studentsRes,
		activeRes,
		paymentsRes,
		recentStudentsRes
	] = await Promise.all([
		supabase.from('academy_students').select('id', { count: 'exact', head: true }).eq('archived', false),
		supabase.from('academy_students').select('id', { count: 'exact', head: true }).eq('archived', false).eq('status', 'active'),
		supabase.from('academy_payments').select('amount'),
		supabase.from('academy_students').select('id, student_id, full_name, email, created_at, registered_at').eq('archived', false).order('registered_at', { ascending: false }).limit(10)
	]);

	const totalStudents = studentsRes.count ?? 0;
	const activeStudents = activeRes.count ?? 0;
	const totalRevenue = (paymentsRes.data ?? []).reduce((sum: number, r: { amount?: number }) => sum + Number(r.amount ?? 0), 0);

	const { data: paymentsWithEnrollment } = await supabase.from('academy_payments').select('enrollment_id, amount');
	const enrollmentIds = (paymentsWithEnrollment ?? []).map((p: { enrollment_id: string | null }) => p.enrollment_id).filter(Boolean);
	let revenuePerCourse: { course_name: string; total: number }[] = [];
	if (enrollmentIds.length > 0) {
		const { data: enrollments } = await supabase.from('academy_enrollments').select('id, course_id, academy_courses(name)').in('id', enrollmentIds);
		const byCourse: Record<string, number> = {};
		for (const p of paymentsWithEnrollment ?? []) {
			const enr = (enrollments ?? []).find((e: { id: string }) => e.id === p.enrollment_id);
			const academyCourse = Array.isArray((enr as { academy_courses?: { name: string }[] | { name: string } | null } | undefined)?.academy_courses)
				? ((enr as { academy_courses?: { name: string }[] | { name: string } | null } | undefined)?.academy_courses as { name: string }[])[0]
				: ((enr as { academy_courses?: { name: string }[] | { name: string } | null } | undefined)?.academy_courses as { name: string } | null | undefined);
			const name = academyCourse?.name ?? 'Other';
			byCourse[name] = (byCourse[name] ?? 0) + Number(p.amount ?? 0);
		}
		revenuePerCourse = Object.entries(byCourse).map(([course_name, total]) => ({ course_name, total }));
	}

	const weekAgo = new Date();
	weekAgo.setDate(weekAgo.getDate() - 7);
	const { data: recentPayments } = await supabase
		.from('academy_payments')
		.select('amount, created_at')
		.gte('created_at', weekAgo.toISOString())
		.order('created_at', { ascending: true });

	return {
		totalStudents,
		activeStudents,
		totalRevenue: Math.round(totalRevenue * 100) / 100,
		recentRegistrations: recentStudentsRes.data ?? [],
		revenuePerCourse,
		paymentTrends: recentPayments ?? []
	};
}
