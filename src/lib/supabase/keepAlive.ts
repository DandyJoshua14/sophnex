import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from './server';
import { env } from '$env/dynamic/private';

/** Between pings (ms). Supabase free projects pause after extended inactivity. */
const INTERVAL_MIN_MS = 4 * 60 * 1000;
const INTERVAL_MAX_MS = 14 * 60 * 1000;

let started = false;

function randomBetween(min: number, max: number): number {
	return min + Math.floor(Math.random() * (max - min + 1));
}

/** Varied SDK surface: PostgREST reads and storage list. */
function pickRandomPing(supabase: SupabaseClient): Promise<unknown> {
	const pings: Array<(c: SupabaseClient) => Promise<unknown>> = [
		async (c) => await c.from('academy_courses').select('id').limit(1),
		async (c) => await c.from('invoices').select('id', { count: 'exact', head: true }),
		async (c) => await c.from('academy_students').select('id').limit(1),
		async (c) => await c.storage.from('academy-students').list('', { limit: 1 }),
		async (c) => await c.from('academy_payments').select('id').limit(1)
	];
	return pings[randomBetween(0, pings.length - 1)](supabase);
}

/**
 * Periodically hits Supabase with a random SDK call after a random delay so the hosted project stays warm.
 * No-ops without SUPABASE_SERVICE_ROLE_KEY. Only for long-lived Node (e.g. adapter-node); serverless workers do not keep timers alive.
 */
export function startSupabaseKeepAlive(): void {
	if (started) return;
	if (!(env.SUPABASE_SERVICE_ROLE_KEY ?? import.meta.env.SUPABASE_SERVICE_ROLE_KEY ?? '')) return;
	started = true;

	const scheduleNext = (): void => {
		setTimeout(async () => {
			try {
				const supabase = createAdminClient();
				await pickRandomPing(supabase);
			} catch {
				// ignore network / transient errors
			}
			scheduleNext();
		}, randomBetween(INTERVAL_MIN_MS, INTERVAL_MAX_MS));
	};

	scheduleNext();
}
