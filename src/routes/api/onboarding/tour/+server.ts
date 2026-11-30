import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';

const VALID_OUTCOMES = ['done', 'skipped'] as const;

/** Persist or reset the signed-in user's per-page onboarding tour state. */
export const POST: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to save tour progress.' }, { status: 401 });

	let body: Record<string, unknown>;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Request body must be JSON.' }, { status: 400 });
	}
	const key = String(body.key ?? '').trim();
	const outcome = String(body.outcome ?? '').trim();
	if (!key || key.length > 200 || !(VALID_OUTCOMES as readonly string[]).includes(outcome)) {
		return json({ error: 'Invalid tour key or outcome.' }, { status: 400 });
	}

	const admin = createAdminClient();
	const { data: profile } = await admin
		.from('profiles')
		.select('tour_state')
		.eq('user_id', user.id)
		.maybeSingle();
	const merged = {
		...((profile as { tour_state?: Record<string, string> } | null)?.tour_state ?? {}),
		[key]: outcome
	};
	const { error } = await admin
		.from('profiles')
		.upsert({ user_id: user.id, tour_state: merged }, { onConflict: 'user_id' });
	if (error) return json({ error: 'Could not save tour progress.' }, { status: 500 });
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to reset tours.' }, { status: 401 });

	const admin = createAdminClient();
	const { error } = await admin
		.from('profiles')
		.upsert({ user_id: user.id, tour_state: {} }, { onConflict: 'user_id' });
	if (error) return json({ error: 'Could not reset tours.' }, { status: 500 });
	return json({ ok: true });
};
