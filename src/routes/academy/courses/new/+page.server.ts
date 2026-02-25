import { createClient } from '$lib/supabase/server';
import { createCourse } from '$lib/academy/db';
import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load() {
	return {};
}

export const actions = {
	create: async (event: RequestEvent) => {
		const form = await event.request.formData();
		const name = String(form.get('name') ?? '').trim();
		const description = (form.get('description') as string)?.trim() || null;
		const duration = (form.get('duration') as string)?.trim() || null;
		const price = Number(form.get('price')) || 0;
		const active = form.get('active') === 'on';
		if (!name) return { error: 'Name is required' };
		const supabase = createClient(event);
		await createCourse(supabase, { name, description, duration, price, active });
		throw redirect(303, '/academy/courses');
	}
};
