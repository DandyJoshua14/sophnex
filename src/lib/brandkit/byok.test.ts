import { describe, expect, it } from 'vitest';
import {
	BYOK_PROVIDER_ID,
	buildChatRequest,
	describeStreamStats,
	extractBusinessName,
	extractHtmlDocument,
	gatewayErrorDetails,
	isCompleteDocument,
	sseReasoningChunk,
	sseTextChunk
} from './byok';

describe('byok request builder (desktop-equivalent wire shape)', () => {
	it('posts to {baseURL}/chat/completions with the raw model passed through', () => {
		const req = buildChatRequest(
			'https://opencode.ai/inference/go/openai/v1/',
			'deepseek-v4.1-flash',
			'sys',
			'brief',
			100
		);
		expect(BYOK_PROVIDER_ID).toBe('open-design-byok');
		expect(req.url).toBe('https://opencode.ai/inference/go/openai/v1/chat/completions');
		expect(req.body).toMatchObject({
			model: 'deepseek-v4.1-flash',
			max_tokens: 100,
			stream: true
		});
	});
});

describe('extractHtmlDocument', () => {
	it('extracts a complete fenced document', () => {
		const raw = 'intro\n```html\n<html><head></head><body>x</body></html>\n```\noutro';
		expect(extractHtmlDocument(raw)).toBe('<html><head></head><body>x</body></html>');
	});

	it('strips a lone opening fence from a truncated stream', () => {
		const raw = '```html\n<html><head></head><body>x';
		expect(extractHtmlDocument(raw)).toBe('<html><head></head><body>x');
	});

	it('returns null when there is no html root', () => {
		expect(extractHtmlDocument('just some text')).toBeNull();
	});
});

describe('isCompleteDocument', () => {
	it('requires a closing html tag', () => {
		expect(isCompleteDocument('<html><body></body></html>')).toBe(true);
		expect(isCompleteDocument('<html><body>')).toBe(false);
	});
});

describe('sseTextChunk', () => {
	it('reads OpenAI delta content', () => {
		expect(sseTextChunk(JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }))).toBe('hi');
	});

	it('ignores non-JSON payloads', () => {
		expect(sseTextChunk('not json')).toBeNull();
	});
});

describe('sseReasoningChunk', () => {
	it('reads reasoning deltas for diagnostics', () => {
		expect(
			sseReasoningChunk(JSON.stringify({ choices: [{ delta: { reasoning_content: 'hmm' } }] }))
		).toBe('hmm');
		expect(
			sseReasoningChunk(JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }))
		).toBeNull();
	});
});

describe('describeStreamStats', () => {
	it('summarises without prompt content', () => {
		expect(
			describeStreamStats({
				chunks: 10,
				contentChars: 2048,
				reasoningChars: 1024,
				finishReason: 'length'
			})
		).toBe('10 chunks, 2.0 KB page text, 1.0 KB reasoning, stop reason: length');
	});
});

describe('extractBusinessName', () => {
	it('reads the title tag', () => {
		expect(
			extractBusinessName('<html><head><title>Acme Bakery</title></head></html>', 'hint')
		).toBe('Acme Bakery');
	});

	it('strips taglines after separators', () => {
		expect(
			extractBusinessName('<title>Klickwise — Security Awareness Platform</title>', 'hint')
		).toBe('Klickwise');
		expect(extractBusinessName('<title>Event B | Modern Luxury Events</title>', 'hint')).toBe(
			'Event B'
		);
		expect(extractBusinessName('<title>Joe’s Diner - Home</title>', 'hint')).toBe('Joe’s Diner');
	});

	it('falls back on placeholders and generic titles', () => {
		expect(extractBusinessName('<title>[Business Name]</title>', 'hint')).toBe('hint');
		expect(extractBusinessName('<title>Home</title>', 'hint')).toBe('hint');
		expect(extractBusinessName('<html><body>no title</body></html>', 'hint')).toBe('hint');
		expect(extractBusinessName('', 'hint')).toBe('hint');
	});
});

describe('gatewayErrorDetails', () => {
	it('surfaces typed gateway errors', () => {
		expect(
			gatewayErrorDetails(JSON.stringify({ error: { type: 'MissingSessionID', message: 'nope' } }))
		).toBe('MissingSessionID: nope');
	});
});
