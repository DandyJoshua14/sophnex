import { describe, expect, it } from 'vitest';
import {
	BYOK_PROVIDER_ID,
	assembleContinuation,
	buildChatRequest,
	buildContinuationBrief,
	buildRevisionBrief,
	describeStreamStats,
	extractBusinessName,
	extractHtmlDocument,
	gatewayErrorDetails,
	isCompleteDocument,
	needsContinuation,
	sseReasoningChunk,
	sseTextChunk,
	sseUsageChunk,
	stripContinuationFences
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
				finishReason: 'length',
				usagePromptTokens: 0,
				usageCompletionTokens: 0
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

describe('sseUsageChunk', () => {
	it('reads gateway usage payloads', () => {
		expect(
			sseUsageChunk(JSON.stringify({ usage: { prompt_tokens: 100, completion_tokens: 50 } }))
		).toEqual({ promptTokens: 100, completionTokens: 50 });
		expect(sseUsageChunk(JSON.stringify({ choices: [{ delta: { content: 'hi' } }] }))).toBeNull();
		expect(sseUsageChunk('not json')).toBeNull();
	});
});

describe('continuation helpers', () => {
	it('detects truncation needing a resume', () => {
		const partial = '<html><head></head><body><p>half';
		expect(
			needsContinuation(partial, {
				chunks: 5,
				contentChars: 30,
				reasoningChars: 0,
				finishReason: 'length',
				usagePromptTokens: 0,
				usageCompletionTokens: 0
			})
		).toBe(true);
	});

	it('does not resume completed or empty streams', () => {
		const done = '<html><head></head><body></body></html>';
		const stats = {
			chunks: 5,
			contentChars: 40,
			reasoningChars: 0,
			finishReason: 'stop' as string | null,
			usagePromptTokens: 0,
			usageCompletionTokens: 0
		};
		expect(needsContinuation(done, stats)).toBe(false);
		expect(needsContinuation('no html here', { ...stats, finishReason: 'length' })).toBe(false);
	});

	it('strips fences from continuation output', () => {
		expect(stripContinuationFences('```html\n<p>tail</p>\n```')).toBe('<p>tail</p>');
		expect(stripContinuationFences('<p>tail</p>')).toBe('<p>tail</p>');
	});

	it('joins parts and collapses echoed overlap once', () => {
		const part1 = `<html><body>${'x'.repeat(600)}<p>tail text here</p>`;
		const part2 = `<p>tail text here</p><p>more</p></body></html>`;
		expect(assembleContinuation(part1, part2)).toBe(`${part1}<p>more</p></body></html>`);
	});

	it('appends cleanly without overlap', () => {
		expect(assembleContinuation('<html><body><p>a', '</p></body></html>')).toBe(
			'<html><body><p>a</p></body></html>'
		);
	});

	it('builds a continuation brief around the partial page', () => {
		const brief = buildContinuationBrief('<html><body>half');
		expect(brief).toContain('<html><body>half');
		expect(brief).toContain('Continue from the exact cut point');
	});
});

describe('buildRevisionBrief', () => {
	it('frames previous page, brief and changes with revise-by-default rule', () => {
		const out = buildRevisionBrief({
			previousHtml: '<html><body>old</body></html>',
			standingBrief: 'Business name hint: Acme',
			userPrompt: 'make it darker'
		});
		expect(out).toContain('<html><body>old</body></html>');
		expect(out).toContain('Business name hint: Acme');
		expect(out).toContain('make it darker');
		expect(out).toContain('revise this in place');
		expect(out).toContain('start over');
	});
});

describe('gatewayErrorDetails', () => {
	it('surfaces typed gateway errors', () => {
		expect(
			gatewayErrorDetails(JSON.stringify({ error: { type: 'MissingSessionID', message: 'nope' } }))
		).toBe('MissingSessionID: nope');
	});
});
