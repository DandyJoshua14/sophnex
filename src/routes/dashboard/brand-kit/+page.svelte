<script lang="ts">
	import { goto } from '$app/navigation';
	import { streamGenerate } from '$lib/brandkit/generate-client';

	let { data } = $props();

	let generating = $state(false);
	let progress = $state('Preparing your brief…');
	let receivedKb = $state(0);
	let genError = $state<string | null>(null);

	let prompt = $state('');

	let quota = $state<{ remaining: number; cap: number } | null>(null);

	$effect(() => {
		fetch('/api/brandkit/quota')
			.then((r) => r.json())
			.then((j) => {
				if (typeof j?.remaining === 'number' && typeof j?.cap === 'number') quota = j;
			})
			.catch(() => {});
	});

	async function startGeneration(e: SubmitEvent) {
		e.preventDefault();
		genError = null;
		if (!prompt.trim()) {
			genError = 'Describe the website you want in a few sentences.';
			return;
		}
		generating = true;
		receivedKb = 0;
		progress = 'Contacting the AI model…';

		try {
			const { projectId } = await streamGenerate({ prompt }, (message, kb) => {
				progress = message;
				receivedKb = kb;
			});
			await goto(`/dashboard/brand-kit/${projectId}`);
		} catch (err) {
			genError =
				err instanceof Error ? err.message : 'Website generation failed. Please try again.';
			generating = false;
		}
	}
</script>

<svelte:head>
	<title>Brand Kit – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-4xl">
	<h1 class="font-display text-2xl font-bold text-[var(--text-primary)]">Brand Starter Kit</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Describe the website you want. The AI builds a complete single-page site you can preview,
		download and publish.
	</p>

	{#if genError}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{genError}</div>
	{/if}

	<div
		class="relative mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-white p-6"
		data-tour="ai-studio"
	>
		<div
			class="pointer-events-none absolute -top-24 right-0 h-64 w-64 rounded-full"
			style="background: var(--gradient-glow);"
			aria-hidden="true"
		></div>
		<div class="relative">
			<div class="mb-4 flex items-center gap-2">
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand)] px-3 py-1 text-[11px] font-semibold tracking-wider text-white uppercase"
				>
					<svg
						class="h-3.5 w-3.5"
						fill="none"
						stroke="currentColor"
						viewBox="0 0 24 24"
						aria-hidden="true"
						><path
							stroke-linecap="round"
							stroke-linejoin="round"
							stroke-width="2"
							d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
						/></svg
					>
					AI Studio
				</span>
				<h2 class="font-display text-base font-semibold text-[var(--text-primary)]">New website</h2>
			</div>
			<form onsubmit={startGeneration}>
				<label for="bk-prompt" class="sr-only">Describe your website</label>
				<div class="prompt-frame {generating ? 'prompt-frame-busy' : ''}">
					{#if generating}
						<div
							class="ai-shimmer pointer-events-none absolute inset-0 rounded-2xl"
							aria-hidden="true"
						></div>
					{/if}
					<div class="relative rounded-[calc(var(--radius-lg)-2px)] bg-[var(--surface)] p-2">
						<textarea
							id="bk-prompt"
							bind:value={prompt}
							rows="7"
							required
							placeholder="e.g. Acme Bakery — a warm, family-run bakery in Lagos. Homepage with our story, a menu section with prices, opening hours and a big order button. Contact: phone, WhatsApp, address. Style: cosy, cream and brown, mobile-friendly."
							disabled={generating}
							class="w-full resize-y rounded-xl bg-transparent px-3 py-2.5 text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none disabled:opacity-60"
						></textarea>
						<div class="flex items-center justify-between gap-3 px-1 pt-2 pb-1">
							<span class="inline-flex items-center gap-2 text-xs text-[var(--text-muted)]">
								{#if generating}
									<span
										class="pulse-glow inline-block h-2 w-2 rounded-full bg-[var(--ai-violet)]"
										aria-hidden="true"
									></span>
								{/if}
								{prompt.trim()
									? `${prompt.trim().split(/\s+/).length} words`
									: 'Tip: name, offerings, style, sections, contact info.'}
							</span>
							<button
								type="submit"
								disabled={generating || !prompt.trim()}
								class="btn-ai rounded-xl px-5 py-2.5 text-sm font-semibold"
							>
								{generating ? progress : 'Generate website'}
							</button>
						</div>
					</div>
				</div>
			</form>
			{#if generating}
				<p class="mt-2 text-xs text-[var(--text-muted)]">
					This can take a minute. Keep this tab open — {receivedKb.toFixed(1)} KB received so far.
				</p>
			{:else}
				<p class="mt-2 text-xs text-[var(--text-muted)]">
					AI-generated. Drafts may be used to train models per the provider's terms — don't include
					secrets or private data.
					{#if quota}
						<span class="font-medium">
							· {(quota.remaining / 1000).toFixed(0)}K of {(quota.cap / 1000).toFixed(0)}K free
							tokens left today</span
						>
					{/if}
				</p>
			{/if}
		</div>
	</div>

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Your websites</h2>
		{#if (data.projects ?? []).length === 0}
			<p
				class="rounded-xl border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--text-muted)]"
			>
				No websites yet — describe one above to get started.
			</p>
		{:else}
			<div class="space-y-3">
				{#each data.projects as p}
					<a
						href="/dashboard/brand-kit/{p.id}"
						class="flex items-center justify-between gap-3 rounded-xl bg-[var(--surface)] p-4 transition-colors hover:bg-[var(--brand-muted)]"
					>
						<div>
							<p class="text-sm font-medium text-[var(--text-primary)]">{p.name}</p>
							<p class="mt-1 text-xs text-[var(--text-muted)]">
								{p.created_at ? new Date(p.created_at).toLocaleString() : ''}
							</p>
						</div>
						<span class="flex shrink-0 items-center gap-2">
							{#if p.is_published}
								<span
									class="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700"
									>Live</span
								>
							{/if}
							<span
								class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
								>{p.status}</span
							>
						</span>
					</a>
				{/each}
			</div>
		{/if}
	</div>
</div>
