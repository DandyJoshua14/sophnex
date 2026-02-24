import { createClient } from '$lib/supabase/server';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const BUCKET = 'receipts';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });

	const formData = await event.request.formData();
	const file = formData.get('file') as File | null;
	if (!file || !(file instanceof File)) return json({ error: 'No file' }, { status: 400 });

	const supabase = createClient(event);
	const ext = file.name.split('.').pop() || 'bin';
	const path = `${projectId}/${crypto.randomUUID()}.${ext}`;

	const { data, error } = await supabase.storage.from(BUCKET).upload(path, await file.arrayBuffer(), {
		contentType: file.type,
		upsert: false
	});
	if (error) return json({ error: error.message }, { status: 500 });

	const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(data.path);
	return json({ url: urlData.publicUrl });
};
