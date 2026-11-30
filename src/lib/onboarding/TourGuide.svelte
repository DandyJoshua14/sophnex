<script lang="ts">
	import { page } from '$app/stores';
	import { tourForPath, tourStateKey, type TourStep } from '$lib/onboarding/tours';
	import { persistTourState } from '$lib/onboarding/tour-state';

	let {
		tourState = {},
		canWrite = false
	}: { tourState?: Record<string, string>; canWrite?: boolean } = $props();

	let playing = $state(false);
	let stepIndex = $state(0);
	let ring = $state<{ top: number; left: number; width: number; height: number } | null>(null);
	let popAbove = $state(false);
	let finishedLocal = $state<Record<string, boolean>>({});
	let nextButton = $state<HTMLButtonElement | null>(null);

	const tour = $derived(tourForPath($page.url.pathname));
	const tourKey = $derived(tour ? tourStateKey(tour) : null);
	const seen = $derived(!!(tourKey && (finishedLocal[tourKey] || tourState[tourKey])));
	const playableSteps = $derived(
		(tour?.steps ?? []).filter((s) => (s.requiresWrite ? canWrite : true))
	);

	function targetEl(step: TourStep): HTMLElement | null {
		return document.querySelector(step.target) as HTMLElement | null;
	}

	function close() {
		playing = false;
		ring = null;
	}

	async function finish(outcome: 'done' | 'skipped') {
		const key = tourKey;
		close();
		if (!key) return;
		finishedLocal = { ...finishedLocal, [key]: true };
		try {
			await persistTourState(key, outcome);
		} catch (e) {
			console.error('Could not save tour progress:', e);
		}
	}

	function showStep(index: number) {
		// Advance past steps whose target is absent (role-gated or conditional UI).
		for (let i = index; i < playableSteps.length; i++) {
			const el = targetEl(playableSteps[i]);
			if (!el) continue;
			stepIndex = i;
			el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
			// Position after the smooth scroll settles.
			window.setTimeout(() => {
				const rect = el.getBoundingClientRect();
				const pad = 8;
				ring = {
					top: Math.max(4, rect.top - pad),
					left: Math.max(4, rect.left - pad),
					width: rect.width + pad * 2,
					height: rect.height + pad * 2
				};
				popAbove = rect.bottom + 260 > window.innerHeight && rect.top > 320;
			}, 350);
			return;
		}
		// No visible steps left — record quietly so the tour never replays.
		void finish('done');
	}

	function next() {
		if (stepIndex >= playableSteps.length - 1) void finish('done');
		else showStep(stepIndex + 1);
	}

	function back() {
		if (stepIndex > 0) showStep(stepIndex - 1);
	}

	function skip() {
		void finish('skipped');
	}

	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape') skip();
	}

	$effect(() => {
		const currentTour = tour;
		const isSeen = seen;
		stepIndex = 0;
		ring = null;
		playing = false;
		if (!currentTour || isSeen || playableSteps.length === 0) return;
		const timer = window.setTimeout(() => {
			playing = true;
			showStep(0);
		}, 600);
		return () => window.clearTimeout(timer);
	});

	$effect(() => {
		if (!playing) return;
		window.requestAnimationFrame(() => nextButton?.focus());
		window.addEventListener('keydown', onKey);
		const onResize = () => showStep(stepIndex);
		window.addEventListener('resize', onResize);
		return () => {
			window.removeEventListener('keydown', onKey);
			window.removeEventListener('resize', onResize);
		};
	});

	const step = $derived(playableSteps[stepIndex]);
</script>

{#if playing && ring && step}
	<!-- Click-blocking scrim -->
	<div class="fixed inset-0 z-[60] bg-transparent" aria-hidden="true"></div>
	<!-- Spotlight ring (separate element so the target itself is untouched) -->
	<div
		class="pointer-events-none fixed z-[61] rounded-xl border-2 border-white transition-all duration-300"
		style="top: {ring.top}px; left: {ring.left}px; width: {ring.width}px; height: {ring.height}px; box-shadow: 0 0 0 9999px rgb(2 6 23 / 0.62);"
		aria-hidden="true"
	></div>
	<!-- Popover: bottom sheet on mobile, floating card on desktop -->
	<div
		class="fixed z-[62] sm:max-w-sm {popAbove ? '' : ''}"
		role="dialog"
		aria-modal="true"
		aria-label={step.title}
	>
		<div
			class="fixed inset-x-3 bottom-3 rounded-2xl border border-[var(--border)] bg-white p-5 shadow-[var(--shadow-lg)] sm:inset-x-auto sm:bottom-auto sm:w-[22rem] {popAbove
				? 'sm:bottom-auto'
				: ''}"
			style={typeof window !== 'undefined' && window.innerWidth >= 640 && ring
				? popAbove
					? `left: ${Math.min(Math.max(8, ring.left), window.innerWidth - 368)}px; top: ${Math.max(8, ring.top - 8 - 240)}px;`
					: `left: ${Math.min(Math.max(8, ring.left), window.innerWidth - 368)}px; top: ${Math.min(ring.top + ring.height + 12, window.innerHeight - 240)}px;`
				: ''}
		>
			<p class="text-[11px] font-bold tracking-[0.14em] text-[var(--text-muted)] uppercase">
				Step {stepIndex + 1} of {playableSteps.length}
			</p>
			<h2 class="mt-1 text-base font-bold text-[var(--text-primary)]">{step.title}</h2>
			<p class="mt-1 text-sm text-[var(--text-secondary)]">{step.body}</p>
			<div class="mt-4 flex items-center gap-2">
				{#if stepIndex > 0}
					<button
						type="button"
						onclick={back}
						class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]"
						>Back</button
					>
				{/if}
				<button
					type="button"
					onclick={next}
					bind:this={nextButton}
					class="btn-ai flex-1 rounded-xl px-4 py-2 text-sm font-semibold"
				>
					{stepIndex >= playableSteps.length - 1 ? 'Done' : 'Next'}
				</button>
				<button
					type="button"
					onclick={skip}
					class="rounded-xl px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
					>Skip tour</button
				>
			</div>
		</div>
	</div>
{/if}
