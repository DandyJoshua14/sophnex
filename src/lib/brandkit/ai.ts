// Server-only OpenCode Go client for AI website generation.
// Never import this module (or the API key) from browser code.
import { env } from '$env/dynamic/private';

const DEFAULT_BASE_URL = 'https://opencode.ai/inference/go';
const MODEL_LIST_TIMEOUT_MS = 15000;

/**
 * OpenCode Go requires chat requests to carry a stable per-conversation
 * session ID for routing/prompt-caching, plus a non-generic User-Agent.
 * One website generation = one conversation.
 */
const CLIENT_USER_AGENT = 'BizOne-BrandKit/1.0';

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
	// Console translates every text model across protocols, so always use the
	// OpenAI-compatible chat-completions path regardless of which native API
	// entry the model lists. Only reject models that are clearly not chat.
	if (api) {
		const keys = Object.keys(api);
		const textProtocols = ['chat-completions', 'responses', 'messages', 'generate-content'];
		const hasTextProtocol = keys.some((k) => textProtocols.includes(k));
		const onlyEmbeddings = keys.length > 0 && keys.every((k) => k === 'embeddings');
		if (!hasTextProtocol || onlyEmbeddings) {
			throw new Error(
				`Model "${modelId}" does not look like a chat model. Set OPENCODE_GO_MODEL to a chat-completions model.`
			);
		}
	}
	return '/openai/v1/chat/completions';
}

/** Normalize catalog text for matching: "muse-spark-1.3" ~ "Muse Spark 1.3". */
function normalizeModelText(value: string): string {
	return value
		.toLowerCase()
		.replace(/[-_.]+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * Resolve the model to use: explicit OPENCODE_GO_MODEL wins; otherwise pick
 * "Muse Spark 1.3" from the live Go catalog (never a hardcoded guessed ID).
 * Throws a descriptive error when it cannot be resolved — generation must
 * never silently swap models, since model choice affects billing, quality
 * and training-data exposure.
 */
export async function resolveModel(): Promise<{ id: string; path: string }> {
	if (cachedModel) return cachedModel;
	const override = env.OPENCODE_GO_MODEL ?? import.meta.env.OPENCODE_GO_MODEL ?? '';
	if (override.trim()) {
		cachedModel = { id: override.trim(), path: '/openai/v1/chat/completions' };
		return cachedModel;
	}
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), MODEL_LIST_TIMEOUT_MS);
	let res: Response;
	try {
		res = await fetch(`${baseUrl()}/v1/models`, {
			headers: { Authorization: `Bearer ${apiKey()}` },
			signal: controller.signal
		});
	} catch (e) {
		clearTimeout(timer);
		throw new Error(
			`Could not reach the OpenCode Go model catalog (${e instanceof Error ? e.message : 'network error'}). Set OPENCODE_GO_MODEL explicitly or try again.`
		);
	} finally {
		clearTimeout(timer);
	}
	if (!res.ok) {
		throw new Error(
			`OpenCode Go model list returned ${res.status}. Check OPENCODE_GO_API_KEY and your Go subscription.`
		);
	}
	const body = (await res.json()) as { data?: GoModelEntry[] };
	const entries = body.data ?? [];
	const byText = (m: GoModelEntry) => normalizeModelText(`${m.id} ${m.name ?? ''}`);
	const exact = entries.find((m) => /\bmuse spark 1[.\s]?3\b/.test(byText(m)));
	const family = exact ?? entries.find((m) => /\bmuse spark\b/.test(byText(m)));
	if (!family) {
		throw new Error(
			'Muse Spark is not in your Go catalog. Check that your workspace has an active Go subscription, that "Allow paid endpoints that train on request data" is enabled (Settings › Privacy), that your region is permitted, or set OPENCODE_GO_MODEL explicitly.'
		);
	}
	cachedModel = { id: family.id, path: chatPathFor(family.api, family.id) };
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

function sseTextChunk(payload: string): string | null {
	// OpenAI chat-completions streaming chunk (+ translated gateway variants).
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

/** Surface Go's typed errors (e.g. MissingSessionID, EntitlementError) plainly. */
function goErrorDetails(body: string): string {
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

/**
 * Generate a website via OpenCode Go with SSE streaming. Streams tokens to
 * onToken (keeps serverless functions alive and drives client progress),
 * then returns the extracted single-file HTML document.
 */
export async function generateWebsiteStream(opts: GenerateOptions): Promise<GenerateResult> {
	const { id: model, path } = await resolveModel();
	// Sized for a complete single-page site (all sections + animations).
	const maxTokens = opts.maxTokens ?? 16000;
	// One stable session ID per generation ("conversation") for Go routing.
	const sessionId =
		typeof crypto !== 'undefined' && 'randomUUID' in crypto
			? crypto.randomUUID()
			: `${Date.now()}-${Math.random().toString(36).slice(2)}`;

	const res = await fetch(`${baseUrl()}${path.startsWith('/') ? path : `/${path}`}`, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${apiKey()}`,
			'Content-Type': 'application/json',
			'x-opencode-session': sessionId,
			'User-Agent': CLIENT_USER_AGENT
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
		const details = goErrorDetails(body);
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
				'OpenCode Go requires an x-opencode-session header (MissingSessionID). Update the app — this request was malformed.'
			);
		}
		throw new Error(`OpenCode Go request failed (${res.status}). ${details}`);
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
	if (!isCompleteDocument(html)) {
		throw new Error(
			'The generation was cut off before finishing the page. Please try again — a shorter brief helps.'
		);
	}
	return { html, model };
}
