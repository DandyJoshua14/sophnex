// Server-only OpenDesign-BYOK website client.
// Never import this module (or any key) from browser code.
//
// This mirrors exactly what the Open Design desktop app puts on the wire
// when it runs its "byok-opencode" agent against an OpenCode Go connection
// (recovered from the shipped desktop bundle):
//   provider id ......... "open-design-byok"
//   transport ........... @ai-sdk/openai-compatible  =>  POST {baseURL}/chat/completions
//   credential .......... the Go API key as the provider apiKey (Bearer)
//   model ............... the raw model string, passed through untouched
// The one addition versus the desktop CLI path is the `x-opencode-session`
// header: the Go gateway rejects chat requests without a UUID session, and
// the CLI normally mints that root session itself. We mint one UUID per
// generation, which is the same routing semantic.

import { env } from '$env/dynamic/private';

// Traceability: matches the desktop daemon's BYOK_OPENCODE_PROVIDER_ID.
export const BYOK_PROVIDER_ID = 'open-design-byok';

const DEFAULT_BASE_URL = 'https://opencode.ai/inference/go/openai/v1';

// ---------------------------------------------------------------------------
// Configuration (server environment only)
// ---------------------------------------------------------------------------

function baseUrl(): string {
	return (
		env.OPENDESIGN_BYOK_BASE_URL ??
		import.meta.env.OPENDESIGN_BYOK_BASE_URL ??
		DEFAULT_BASE_URL
	).replace(/\/+$/, '');
}

function apiKey(): string {
	const key = env.OPENCODE_GO_API_KEY ?? import.meta.env.OPENCODE_GO_API_KEY ?? '';
	if (!key) {
		throw new Error(
			'OPENCODE_GO_API_KEY is not configured. It is the BYOK provider credential — add it to the server environment (never to client code).'
		);
	}
	return key;
}

// The desktop BYOK flow accepts no default model: an empty/"default" model
// is rejected before anything runs. Same here — fail loud instead of
// silently swapping models (billing, quality and training-data exposure
// depend on the choice). Suggested values live in .env.example.
function modelId(): string {
	const model = (env.OPENDESIGN_BYOK_MODEL ?? import.meta.env.OPENDESIGN_BYOK_MODEL ?? '').trim();
	if (!model || model.toLowerCase() === 'default') {
		throw new Error(
			'OPENDESIGN_BYOK_MODEL is not configured. Set it to the model string from your working Open Design desktop BYOK connection (e.g. deepseek-v4.1-flash).'
		);
	}
	return model;
}

// ---------------------------------------------------------------------------
// Pure helpers (unit-tested)
// ---------------------------------------------------------------------------

export interface ChatRequest {
	url: string;
	body: Record<string, unknown>;
}

/** Build the desktop-equivalent chat request (headers carry the secret). */
export function buildChatRequest(
	base: string,
	model: string,
	systemPrompt: string,
	userBrief: string,
	maxTokens: number
): ChatRequest {
	const root = base.replace(/\/+$/, '');
	return {
		url: `${root}/chat/completions`,
		body: {
			model,
			messages: [
				{ role: 'system', content: systemPrompt },
				{ role: 'user', content: userBrief }
			],
			max_tokens: maxTokens,
			stream: true,
			// Ask for a final usage payload for quota metering; gateways that
			// don't support it simply omit it (fallback: char-based estimate).
			stream_options: { include_usage: true }
		}
	};
}

export function newSessionId(): string {
	if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
	return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Extract the first fenced ```html block, tolerating truncation and fence variants. */
export function extractHtmlDocument(raw: string): string | null {
	let candidate = raw.trim();
	// Prefer a complete fenced block, but also strip a leading fence opener
	// when the closing fence is missing (truncated stream) so markers never
	// leak into saved pages.
	const fenced = candidate.match(/```(?:html)?\s*([\s\S]*?)```/i);
	if (fenced) {
		candidate = fenced[1].trim();
	} else {
		candidate = candidate
			.replace(/^```(?:\w+)?\s*/i, '')
			.replace(/```\s*$/, '')
			.trim();
	}
	if (!/<html[\s>]/i.test(candidate)) return null;
	return candidate;
}

/** A complete document must close the root element — otherwise the stream was cut off. */
export function isCompleteDocument(html: string): boolean {
	return /<\/html\s*>/i.test(html);
}

/**
 * Determine the business name the AI chose, from the generated <title>.
 * Titles follow the "Name" or "Name — tagline" format; placeholders and
 * generic junk fall back to the provided fallback (usually the brief hint).
 */
export function extractBusinessName(html: string, fallback = ''): string {
	const safeFallback = fallback.trim();
	const m = html.match(/<title[^>]*>([\s\S]*?)<\/title\s*>/i);
	const raw = (m?.[1] ?? '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	if (!raw) return safeFallback;
	const head = raw.split(/\s*[—–|·•:]\s*|\s+-\s+/)[0].trim();
	const clean = head
		.replace(/\s*\b(official\s+(website|site)|home\s?page|home|welcome)\b\.?$/i, '')
		.trim();
	if (!clean || /^\[.*\]$/.test(clean) || /^(home|website|untitled|my\s+business)$/i.test(clean)) {
		return safeFallback;
	}
	return clean;
}

/** Pull text out of one OpenAI chat-completions SSE payload (+ gateway variants). */
export function sseTextChunk(payload: string): string | null {
	try {
		const json = JSON.parse(payload);
		const delta = json?.choices?.[0]?.delta?.content;
		if (typeof delta === 'string' && delta) return delta;
		const content = json?.choices?.[0]?.message?.content;
		if (typeof content === 'string' && content) return content;
		const outputText = json?.output_text;
		if (typeof outputText === 'string' && outputText) return outputText;
		const deltaText = json?.delta?.text;
		if (typeof deltaText === 'string' && deltaText) return deltaText;
	} catch {
		/* not JSON — ignore */
	}
	return null;
}

/** Pull reasoning text out of one SSE payload (diagnostics only — never saved). */
export function sseReasoningChunk(payload: string): string | null {
	try {
		const json = JSON.parse(payload);
		const reasoning = json?.choices?.[0]?.delta?.reasoning_content;
		if (typeof reasoning === 'string' && reasoning) return reasoning;
	} catch {
		/* not JSON — ignore */
	}
	return null;
}

/** Pull gateway-reported token usage out of one SSE payload, when present. */
export function sseUsageChunk(payload: string): { promptTokens: number; completionTokens: number } | null {
	try {
		const json = JSON.parse(payload);
		const usage = json?.usage;
		if (usage && typeof usage === 'object') {
			const promptTokens = Number(usage.prompt_tokens ?? 0);
			const completionTokens = Number(usage.completion_tokens ?? 0);
			if (Number.isFinite(promptTokens) && Number.isFinite(completionTokens)) {
				return { promptTokens, completionTokens };
			}
		}
	} catch {
		/* not JSON — ignore */
	}
	return null;
}

export interface StreamStats {
	chunks: number;
	contentChars: number;
	reasoningChars: number;
	finishReason: string | null;
	usagePromptTokens: number;
	usageCompletionTokens: number;
}

/** Human-readable one-liner for logs and error messages (no prompt content). */
export function describeStreamStats(stats: StreamStats): string {
	const usage =
		stats.usagePromptTokens > 0 || stats.usageCompletionTokens > 0
			? `, usage: ${stats.usagePromptTokens} in / ${stats.usageCompletionTokens} out`
			: '';
	return (
		`${stats.chunks} chunks, ${(stats.contentChars / 1024).toFixed(1)} KB page text, ` +
		`${(stats.reasoningChars / 1024).toFixed(1)} KB reasoning, stop reason: ${stats.finishReason ?? 'unknown'}${usage}`
	);
}

/** Surface the gateway's typed errors (e.g. MissingSessionID, EntitlementError) plainly. */
export function gatewayErrorDetails(body: string): string {
	try {
		const json = JSON.parse(body) as {
			type?: string;
			error?: { type?: string; message?: string };
			message?: string;
		};
		const kind = json?.error?.type ?? json?.type;
		const message = json?.error?.message ?? json?.message;
		if (kind || message) return [kind, message].filter(Boolean).join(': ');
	} catch {
		/* not JSON — fall through */
	}
	return body.slice(0, 200);
}

// ---------------------------------------------------------------------------
// Streaming generation
// ---------------------------------------------------------------------------

export interface GenerateOptions {
	systemPrompt: string;
	userBrief: string;
	maxTokens?: number;
	onToken?: (text: string) => void;
	onStatus?: (message: string) => void;
	signal?: AbortSignal;
}

export interface GenerateResult {
	html: string;
	model: string;
	baseUrl: string;
	/** True when a second continuation pass was needed to finish the page. */
	continued: boolean;
	/** Gateway-reported token usage, when the gateway sends it. */
	usage: { promptTokens: number; completionTokens: number } | null;
	/** Character counts for fallback estimates. */
	contentChars: number;
	reasoningChars: number;
}

// ---------------------------------------------------------------------------
// Continuation: when a long page is cut off (finish_reason=length), resume
// from the exact cut point instead of failing. One bounded extra pass.
// ---------------------------------------------------------------------------

const CONTINUATION_SYSTEM = `You are completing a cut-off single-page HTML website. Output ONLY the missing remainder as raw HTML: no fenced code blocks, no preamble, no explanation, no repetition of what already exists. Begin exactly where the partial page ends — even mid-tag or mid-word — and write through to the proper closing </body></html>. Keep the same design language, business name, and facts as the partial page. Never restate these instructions.`;

/** Build the continuation request body content from a truncated partial page. */
export function buildContinuationBrief(partialHtml: string): string {
	return (
		`PARTIAL PAGE (cut off mid-document — continue it):\n\n${partialHtml}\n\n` +
		`Continue from the exact cut point above. Output only the missing remainder as raw HTML.`
	);
}

/** Strip fence markers from continuation output (it should be raw HTML already). */
export function stripContinuationFences(text: string): string {
	return text
		.trim()
		.replace(/^```(?:html)?\s*/i, '')
		.replace(/```\s*$/, '')
		.trim();
}

/**
 * Join a truncated first pass with its continuation. Guards against the model
 * echoing the tail of the partial page: if the continuation starts with text
 * already present at the end of part 1, the overlap is emitted once.
 */
export function assembleContinuation(part1: string, part2raw: string): string {
	const part2 = stripContinuationFences(part2raw);
	if (!part2) return part1;
	// Overlap window: last 500 chars of part 1 vs start of part 2. Any genuine
	// suffix/prefix match is an echo worth collapsing (fresh content never
	// repeats the tail verbatim); the 16-char floor avoids stripping tiny
	// coincidences like a shared `>` or tag fragment.
	const tail = part1.slice(-500);
	const maxOverlap = Math.min(500, part2.length, tail.length);
	const minOverlap = 16;
	for (let len = maxOverlap; len >= minOverlap; len--) {
		if (part2.startsWith(tail.slice(tail.length - len))) {
			return part1 + part2.slice(len);
		}
	}
	return part1 + part2;
}

/** True when the stream stopped on length with a real (but unfinished) page. */
export function needsContinuation(fullText: string, stats: StreamStats): boolean {
	if (stats.finishReason !== 'length') return false;
	const partial = extractHtmlDocument(fullText);
	return partial !== null && !isCompleteDocument(partial);
}

// ---------------------------------------------------------------------------
// Revision: when a project already has a version, feed the current page back
// in and revise it in place (default) instead of generating blind.
// ---------------------------------------------------------------------------

export interface RevisionInput {
	previousHtml: string;
	standingBrief: string;
	userPrompt: string;
}

/** Build the revision user message: standing facts + current page + changes. */
export function buildRevisionBrief(input: RevisionInput): string {
	return (
		`STANDING BRIEF (business facts — stay consistent with these):\n${input.standingBrief}\n\n` +
		`CURRENT PAGE (revise this in place — do not rebuild from scratch unless the changes below explicitly ask for a fresh start such as "start over", "from scratch", "completely different", "new site", or "discard everything"):\n` +
		`\`\`\`html\n${input.previousHtml}\n\`\`\`\n\n` +
		`CHANGES REQUESTED (default: edit the current page above; start blank ONLY if explicitly asked):\n${input.userPrompt}`
	);
}

function emptyStats(): StreamStats {
	return {
		chunks: 0,
		contentChars: 0,
		reasoningChars: 0,
		finishReason: null,
		usagePromptTokens: 0,
		usageCompletionTokens: 0
	};
}

function mergeStats(a: StreamStats, b: StreamStats): StreamStats {
	return {
		chunks: a.chunks + b.chunks,
		contentChars: a.contentChars + b.contentChars,
		reasoningChars: a.reasoningChars + b.reasoningChars,
		finishReason: b.finishReason ?? a.finishReason,
		usagePromptTokens: a.usagePromptTokens + b.usagePromptTokens,
		usageCompletionTokens: a.usageCompletionTokens + b.usageCompletionTokens
	};
}

/** POST one chat-completions request and stream its SSE body. Shared by both passes. */
async function postChatCompletions(
	base: string,
	model: string,
	systemPrompt: string,
	userBrief: string,
	maxTokens: number,
	headers: Record<string, string>,
	opts: GenerateOptions
): Promise<{ full: string; stats: StreamStats }> {
	const { url, body } = buildChatRequest(base, model, systemPrompt, userBrief, maxTokens);
	return postChatCompletionsRaw(url, body, headers, opts);
}

async function postChatCompletionsRaw(
	url: string,
	body: Record<string, unknown>,
	headers: Record<string, string>,
	opts: GenerateOptions
): Promise<{ full: string; stats: StreamStats }> {
	const res = await fetch(url, {
		method: 'POST',
		headers,
		body: JSON.stringify(body),
		signal: opts.signal
	});

	if (!res.ok) {
		const raw = await res.text().catch(() => '');
		const details = gatewayErrorDetails(raw);
		if (res.status === 401)
			throw new Error(
				`OpenCode Go rejected the API key (401). Check OPENCODE_GO_API_KEY. ${details}`
			);
		if (res.status === 403)
			throw new Error(
				`OpenCode Go refused the request (403): ${details || 'the model may require a paid plan or Go subscription.'}`
			);
		if (res.status === 429)
			throw new Error(`OpenCode Go rate limit hit (429). Wait a moment and try again. ${details}`);
		if (res.status === 400 && /MissingSessionID/i.test(details)) {
			throw new Error(
				'OpenCode Go requires a UUID x-opencode-session header (MissingSessionID). Update the app — this request was malformed.'
			);
		}
		throw new Error(`Website generation request failed (${res.status}). ${details}`);
	}
	if (!res.body) throw new Error('The AI endpoint returned an empty response body.');

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let full = '';
	const stats: StreamStats = emptyStats();

	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const lines = buffer.split('\n');
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			const trimmed = line.trim();
			if (!trimmed.startsWith('data:')) continue;
			const payload = trimmed.slice(5).trim();
			if (payload === '[DONE]') continue;
			if (!payload) continue;
			stats.chunks += 1;
			try {
				const json = JSON.parse(payload);
				const reason = json?.choices?.[0]?.finish_reason;
				if (typeof reason === 'string' && reason) stats.finishReason = reason;
			} catch {
				/* finish reason is best-effort */
			}
			const usage = sseUsageChunk(payload);
			if (usage) {
				stats.usagePromptTokens = usage.promptTokens;
				stats.usageCompletionTokens = usage.completionTokens;
			}
			const reasoning = sseReasoningChunk(payload);
			if (reasoning) stats.reasoningChars += reasoning.length;
			const text = sseTextChunk(payload);
			if (text) {
				full += text;
				stats.contentChars += text.length;
				opts.onToken?.(text);
			}
		}
	}

	return { full, stats };
}

/**
 * Generate a website through the OpenDesign-BYOK path: stream tokens from
 * POST {baseURL}/chat/completions (keeps serverless functions alive and
 * drives client progress), then return the extracted single-file document.
 *
 * Long pages that hit the token budget mid-document are resumed automatically
 * with one bounded continuation pass before giving up.
 */
export async function generateWebsiteStream(opts: GenerateOptions): Promise<GenerateResult> {
	const base = baseUrl();
	const model = modelId();
	// Reasoning models spend a large share of the budget thinking before
	// writing: ~9-10k tokens of reasoning were observed before a single page.
	// 24000 leaves room for that plus a complete ~40 KB page. Tunable via
	// OPENDESIGN_BYOK_MAX_TOKENS without a code change.
	const envCap = Number(
		env.OPENDESIGN_BYOK_MAX_TOKENS ?? import.meta.env.OPENDESIGN_BYOK_MAX_TOKENS
	);
	const maxTokens =
		opts.maxTokens ?? (Number.isFinite(envCap) && envCap > 0 ? Math.floor(envCap) : 24000);
	// One stable UUID session per generation ("conversation") for Go routing —
	// the web equivalent of the CLI's root session.
	const sessionId = newSessionId();
	const headers = {
		Authorization: `Bearer ${apiKey()}`,
		'Content-Type': 'application/json',
		'x-opencode-session': sessionId
	};

	const first = await postChatCompletions(base, model, opts.systemPrompt, opts.userBrief, maxTokens, headers, opts);
	let full = first.full;
	let stats = first.stats;
	let continued = false;

	// Resume once when the page was cut off mid-document.
	if (needsContinuation(full, stats)) {
		const partial = extractHtmlDocument(full);
		if (partial) {
			opts.onStatus?.('First draft ran out of space — continuing where it stopped…');
			const { url: contUrl, body: contBody } = buildChatRequest(
				base,
				model,
				CONTINUATION_SYSTEM,
				buildContinuationBrief(partial),
				maxTokens
			);
			const second = await postChatCompletionsRaw(contUrl, contBody, headers, opts);
			full = assembleContinuation(full, second.full);
			stats = mergeStats(stats, second.stats);
			continued = true;
		}
	}

	const summary = describeStreamStats(stats);
	console.info(
		`Brand Kit generation stream finished (${model}, continued: ${continued}): ${summary}.`
	);

	const usage =
		stats.usagePromptTokens > 0 || stats.usageCompletionTokens > 0
			? { promptTokens: stats.usagePromptTokens, completionTokens: stats.usageCompletionTokens }
			: null;

	const html = extractHtmlDocument(full);
	if (!html) {
		if (stats.contentChars === 0 && stats.reasoningChars > 0) {
			throw new Error(
				'The AI thought about your request but didn’t start writing the page. Simplify the brief — fewer sections and services — and try again.'
			);
		}
		throw new Error(
			'The AI response didn’t contain a usable page. Simplify the brief and try again.'
		);
	}
	if (!isCompleteDocument(html)) {
		throw new Error(
			'This website ran out of space before it finished — nothing was saved. ' +
				'Try again with a shorter brief: fewer sections or services, plainer styling. ' +
				'Tip: generate the core page first, then add extras with “Generate new version”.'
		);
	}
	return {
		html,
		model,
		baseUrl: base,
		continued,
		usage,
		contentChars: stats.contentChars,
		reasoningChars: stats.reasoningChars
	};
}
