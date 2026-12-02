// Server-only daily token quota for Brand Kit generation.
// Free phase: one shared pool per organisation (OPENDESIGN_BYOK_DAILY_CAP,
// default 200_000). Paid phase: getDailyCap() becomes a plan lookup —
// callers never change.

import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';

export const DEFAULT_DAILY_CAP = 200_000;
const CHARS_PER_TOKEN = 4;

/** Daily cap in tokens. Env override now; plan lookup later. */
export function getDailyCap(): number {
	const raw = Number(env.OPENDESIGN_BYOK_DAILY_CAP ?? import.meta.env.OPENDESIGN_BYOK_DAILY_CAP);
	return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_DAILY_CAP;
}

/** UTC day bucket 'YYYY-MM-DD' for the usage ledger. */
export function usageDayUTC(d: Date = new Date()): string {
	return d.toISOString().slice(0, 10);
}

/** ISO timestamp of the next UTC midnight (when the pool resets). */
export function nextResetUTC(day: string = usageDayUTC()): string {
	const reset = new Date(`${day}T00:00:00.000Z`);
	reset.setUTCDate(reset.getUTCDate() + 1);
	return reset.toISOString();
}

/**
 * Fallback token estimate when the gateway omits the usage payload.
 * Reasoning counts — it is the dominant cost on long briefs.
 */
export function estimateTokens(
	contentChars: number,
	reasoningChars: number,
	promptChars: number
): { promptTokens: number; completionTokens: number } {
	return {
		promptTokens: Math.max(0, Math.ceil(promptChars / CHARS_PER_TOKEN)),
		completionTokens: Math.max(0, Math.ceil((contentChars + reasoningChars) / CHARS_PER_TOKEN))
	};
}

export interface QuotaStatus {
	cap: number;
	used: number;
	remaining: number;
	resetsAt: string;
}

/** Read today's pool for an org. Missing row = nothing spent yet. */
export async function checkQuota(admin: SupabaseClient, orgId: string): Promise<QuotaStatus> {
	const cap = getDailyCap();
	const day = usageDayUTC();
	const { data } = await admin
		.from('brandkit_daily_usage')
		.select('total_tokens')
		.eq('org_id', orgId)
		.eq('day', day)
		.maybeSingle();
	const used = Number((data as { total_tokens?: number } | null)?.total_tokens ?? 0);
	return { cap, used, remaining: Math.max(0, cap - used), resetsAt: nextResetUTC(day) };
}

/** Add one successful generation to today's pool. Failures record nothing. */
export async function recordUsage(
	admin: SupabaseClient,
	orgId: string,
	promptTokens: number,
	completionTokens: number
): Promise<void> {
	const day = usageDayUTC();
	const { data: current } = await admin
		.from('brandkit_daily_usage')
		.select('prompt_tokens, completion_tokens, total_tokens, generations')
		.eq('org_id', orgId)
		.eq('day', day)
		.maybeSingle();
	const cur = (current ?? {}) as {
		prompt_tokens?: number;
		completion_tokens?: number;
		total_tokens?: number;
		generations?: number;
	};
	const { error } = await admin.from('brandkit_daily_usage').upsert(
		{
			org_id: orgId,
			day,
			prompt_tokens: (cur.prompt_tokens ?? 0) + Math.max(0, Math.floor(promptTokens)),
			completion_tokens: (cur.completion_tokens ?? 0) + Math.max(0, Math.floor(completionTokens)),
			total_tokens:
				(cur.total_tokens ?? 0) + Math.max(0, Math.floor(promptTokens + completionTokens)),
			generations: (cur.generations ?? 0) + 1,
			updated_at: new Date().toISOString()
		},
		{ onConflict: 'org_id,day' }
	);
	if (error) console.error('Brand Kit quota record failed:', error);
}
