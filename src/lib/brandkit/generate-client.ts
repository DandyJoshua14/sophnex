// Browser-side helper for streaming a website generation from
// POST /api/brandkit/generate (SSE). Keeps the SSE parsing logic in one place.
export interface GeneratePayload {
	projectId?: string;
	name?: string;
	industry?: string;
	style?: string;
	colors?: string;
	description?: string;
	services?: string;
	contact?: string;
	prompt: string;
}

export interface GenerateResult {
	projectId: string;
	version: number;
	versionId: string;
}

export async function streamGenerate(
	payload: GeneratePayload,
	onStatus: (message: string, bytesKb: number) => void
): Promise<GenerateResult> {
	const res = await fetch('/api/brandkit/generate', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});

	if (!res.ok || !res.body) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { error?: string }).error || `Generation failed (${res.status}).`);
	}

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let projectId: string | null = null;
	let version = 0;
	let versionId = '';

	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const blocks = buffer.split('\n\n');
		buffer = blocks.pop() ?? '';
		for (const block of blocks) {
			let ev = '';
			let payloadText = '';
			for (const line of block.split('\n')) {
				if (line.startsWith('event:')) ev = line.slice(6).trim();
				else if (line.startsWith('data:')) payloadText += line.slice(5).trim();
			}
			if (ev === 'status') {
				try {
					const s = JSON.parse(payloadText) as { phase?: string; message?: string; bytes?: number };
					if (s.message) onStatus(s.message, (s.bytes ?? 0) / 1024);
					else if (s.phase === 'tokens')
						onStatus(
							`Writing your website… (${((s.bytes ?? 0) / 1024).toFixed(1)} KB)`,
							(s.bytes ?? 0) / 1024
						);
				} catch {
					/* ignore malformed status */
				}
			} else if (ev === 'done') {
				const d = JSON.parse(payloadText) as {
					projectId?: string;
					version?: number;
					versionId?: string;
				};
				if (d.projectId) projectId = d.projectId;
				if (typeof d.version === 'number') version = d.version;
				if (d.versionId) versionId = d.versionId;
			} else if (ev === 'error') {
				let message = 'Website generation failed.';
				try {
					const d = JSON.parse(payloadText) as { message?: string };
					if (d.message) message = d.message;
				} catch {
					/* keep default */
				}
				throw new Error(message);
			}
		}
	}

	if (!projectId) throw new Error('Generation finished without a project. Please try again.');
	return { projectId, version, versionId };
}
