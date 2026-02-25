import { createAdminClient } from '$lib/supabase/server';
import { fail } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load() {
	try {
		const supabase = createAdminClient();
		const { data: courses } = await supabase.from('academy_courses').select('id, name, price').eq('active', true).order('name');
		return { courses: courses ?? [] };
	} catch {
		return { courses: [] };
	}
}

export const actions = {
	register: async (event: RequestEvent) => {
		const form = await event.request.formData();
		const full_name = String(form.get('full_name') ?? '').trim();
		const email = String(form.get('email') ?? '').trim();
		const phone = (form.get('phone') as string)?.trim() || null;
		const course_id = (form.get('course_id') as string)?.trim();
		const photo = form.get('passport_photo') as File | null;
		if (!full_name || !email) return fail(400, { error: 'Full name and email are required.' });
		if (!course_id) return fail(400, { error: 'Please select a course.' });

		const supabase = createAdminClient();
		let profile_image_path: string | null = null;
		if (photo && photo.size > 0) {
			const ext = photo.name.split('.').pop() || 'jpg';
			const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
			const { error: uploadError } = await supabase.storage.from('academy-students').upload(path, photo, { contentType: photo.type, upsert: false });
			if (uploadError) return fail(500, { error: 'Failed to upload photo. Try again.' });
			profile_image_path = path;
		}

		const { data: draft, error } = await supabase
			.from('academy_registration_drafts')
			.insert({ full_name, email, phone, course_id, profile_image_path })
			.select('id')
			.single();
		if (error) return fail(500, { error: 'Failed to save registration.' });

		return {
			success: true,
			message: 'Registration submitted. Payment integration (Paystack) will be configured soon.',
			draftId: draft?.id
		};
	}
};
