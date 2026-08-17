import { createClient } from '$lib/supabase/server';
import { getCourseById, updateCourse } from '$lib/academy/db';
import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const id = event.params.id;
	if (!id) throw redirect(303, '/academy/courses');
	const course = await getCourseById(supabase, id);
	return { course };
}

export const actions = {
	update: async (event: RequestEvent) => {
		const id = event.params.id;
		if (!id) return { error: 'Course ID is required' };
		const form = await event.request.formData();
		const name = String(form.get('name') ?? '').trim();
		const description = (form.get('description') as string)?.trim() || null;
		const duration = (form.get('duration') as string)?.trim() || null;
		const price = Number(form.get('price')) || 0;
		const active = form.get('active') === 'on';
		if (!name) return { error: 'Name is required' };
		const supabase = createClient(event);
		await updateCourse(supabase, id, { name, description, duration, price, active });
		throw redirect(303, '/academy/courses');
	}
};
