<script lang="ts">
	import { toasts, toast } from '$lib/stores/toast';
	import { fly } from 'svelte/transition';

	const classes: Record<string, string> = {
		success: 'bg-emerald-600 text-white shadow-[var(--shadow)]',
		error: 'bg-red-600 text-white shadow-[var(--shadow)]',
		info: 'text-white shadow-[var(--shadow)]'
	};
</script>

<div class="fixed bottom-4 right-4 z-[80] flex flex-col gap-2" aria-live="polite">
	{#each $toasts as t (t.id)}
		<div
			transition:fly={{ y: 20, duration: 200 }}
			class="flex items-center gap-3 rounded-xl border border-white/10 px-4 py-3 {classes[t.type]}"
			style={t.type === 'info' ? 'background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);' : ''}
		>
			<span class="flex-1 text-sm font-medium">{t.message}</span>
			<button
				type="button"
				onclick={() => toast.dismiss(t.id)}
				class="rounded p-1 hover:opacity-80"
				aria-label="Dismiss"
			>
				<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
			</button>
		</div>
	{/each}
</div>
