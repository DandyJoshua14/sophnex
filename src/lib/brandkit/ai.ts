// Server-only OpenCode Go client for AI website generation.
// Never import this module (or the API key) from browser code.
import { env } from '$env/dynamic/private';

const DEFAULT_BASE_URL = 'https://opencode.ai/inference/go';
const MODEL_LIST_TIMEOUT_MS = 15000;
const FALLBACK_MODEL_ID = 'deepseek-v4.1-flash';

function baseUrl(): string {
	return (
		env.OPENCODE_GO_API_URL ??
		import.meta.env.OPENCODE_GO_API_URL ??
		DEFAULT_BASE_URL
	).replace(/\/+$/, '');
}

function apiKey(): string {
	const key = env.OPENCODE_GO_API_KEY ?? import.meta.env.OPENCODE_GO_API_KEY ?? '';
	if (!key) {
		throw new Error(
			'OPENCODE_GO_API_KEY is not configured. Add it to the server environment (never to client code).'
		);
	}
	return key;
}

interface GoModelEntry {
	id: string;
	name?: string;
	api?: Record<string, { base_url?: string }>;
	[key: string]: unknown;
}

let cachedModel: { id: string; path: string } | null = null;

function chatPathFor(api: GoModelEntry['api'] | undefined, modelId: string): string {
	// Prefer an OpenAI-compatible chat-completions endpoint for the model;
	// fall back to the responses protocol, then Anthropic messages.
	if (api?.['chat-completions']?.base_url) {
		const base = String(api['chat-completions'].base_url).replace(/\/+$/, '');
		const prefix = base.replace(/^https:\/\/opencode\.ai\/inference\/go/, '');
		return `${prefix || ''}/chat/completions`.replace(/^\/*/, '/');
	}
	if (api?.responses?.base_url) return '/openai/v1/responses';
	// Anthropic family needs a different request shape; surfaced as unsupported for v1.
	throw new Error(
		`Model "${modelId}" does not expose an OpenAI-compatible endpoint. Set OPENCODE_GO_MODEL to a chat-completions model.`
	);
}

/**
 * Resolve the model to use: explicit OPENCODE_GO_MODEL wins; otherwise look
 * up "muse spark" in the live Go catalog so we never hardcode a guessed ID.
 * Falls back to the AGENTS.md-designated model if lookup fails.
 */
export async function resolveModel(): Promise<{ id: string; path: string }> {
	if (cachedModel) return cachedModel;
	const override = env.OPENCODE_GO_MODEL ?? import.meta.env.OPENCODE_GO_MODEL ?? '';
	if (override.trim()) {
		cachedModel = { id: override.trim(), path: '/openai/v1/chat/completions' };
		return cachedModel;
	}
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), MODEL_LIST_TIMEOUT_MS);
		const res = await fetch(`${baseUrl()}/v1/models`, {
			headers: { Authorization: `Bearer ${apiKey()}` },
			signal: controller.signal
		});
		clearTimeout(timer);
		if (!res.ok) throw new Error(`model list returned ${res.status}`);
		const body = (await res.json()) as { data?: GoModelEntry[] };
		const match = (body.data ?? []).find((m) => /muse.?spark/i.test(`${m.id} ${m.name ?? ''}`));
		if (match) {
			cachedModel = { id: match.id, path: chatPathFor(match.api, match.id) };
			return cachedModel;
		}
	} catch (e) {
		console.error('OpenCode Go model auto-resolve failed, using fallback:', e);
	}
	cachedModel = { id: FALLBACK_MODEL_ID, path: '/openai/v1/chat/completions' };
	return cachedModel;
}

export interface GenerateOptions {
	systemPrompt: string;
	userBrief: string;
	maxTokens?: number;
	onToken?: (text: string) => void;
	signal?: AbortSignal;
}

export interface GenerateResult {
	html: string;
	model: string;
}

/** Extract the first fenced ```html block; fall back to the trimmed response. */
export function extractHtmlDocument(raw: string): string | null {
	const fenced = raw.match(/```html\s*([\s\S]*?)```/i);
	const candidate = (fenced ? fenced[1] : raw).trim();
	if (!/<html[\s>]/i.test(candidate)) return null;
	return candidate;
}

function sseTextChunk(payload: string): string | null {
	// OpenAI chat-completions streaming chunk.
	try {
		const json = JSON.parse(payload);
		const delta = json?.choices?.[0]?.delta?.content;
		if (typeof delta === 'string' && delta) return delta;
		// Some gateways use a message envelope instead of delta.
		const content = json?.choices?.[0]?.message?.content;
		if (typeof content === 'string' && content) return content;
	} catch {
		/* not JSON — ignore */
	}
	return null;
}

/**
 * Generate a website via OpenCode Go with SSE streaming. Streams tokens to
 * onToken (keeps serverless functions alive and drives client progress),
 * then returns the extracted single-file HTML document.
 */
export async function generateWebsiteStream(opts: GenerateOptions): Promise<GenerateResult> {
	const { id: model, path } = await resolveModel();
	const maxTokens = opts.maxTokens ?? 12000;

	const res = await fetch(`${baseUrl()}${path.startsWith('/') ? path : `/${path}`}`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${apiKey()}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			model,
			messages: [
				{ role: 'system', content: opts.systemPrompt },
				{ role: 'user', content: opts.userBrief }
			],
			max_tokens: maxTokens,
			stream: true
		}),
		signal: opts.signal
	});

	if (!res.ok) {
		const body = await res.text().catch(() => '');
		if (res.status === 401)
			throw new Error('OpenCode Go rejected the API key (401). Check OPENCODE_GO_API_KEY.');
		if (res.status === 403)
			throw new Error(
				'OpenCode Go refused the request (403). The model may require a paid plan or Go subscription.'
			);
		if (res.status === 429)
			throw new Error('OpenCode Go rate limit hit (429). Wait a moment and try again.');
		throw new Error(`OpenCode Go request failed (${res.status}). ${body.slice(0, 200)}`);
	}
	if (!res.body) throw new Error('OpenCode Go returned an empty response body.');

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let full = '';
	let sawDone = false;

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
			if (payload === '[DONE]') {
				sawDone = true;
				continue;
			}
			if (!payload) continue;
			const text = sseTextChunk(payload);
			if (text) {
				full += text;
				opts.onToken?.(text);
			}
		}
	}
	void sawDone;

	const html = extractHtmlDocument(full);
	if (!html) {
		throw new Error(
			'The AI response did not contain a valid HTML document. Try again or simplify the brief.'
		);
	}
	return { html, model };
}
