<script lang="ts">
	interface Props {
		open: boolean;
		title: string;
		onclose: () => void;
		children?: import('svelte').Snippet;
	}

	let { open, title, onclose, children }: Props = $props();
</script>

{#if open}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4"
		role="dialog"
		aria-modal="true"
		aria-labelledby="modal-title"
	>
		<div role="button" tabindex="-1" class="fixed inset-0 bg-black/40 backdrop-blur-sm" aria-label="Close" onclick={onclose} onkeydown={(e) => e.key === 'Escape' && onclose()}></div>
		<div class="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow-lg)]">
			<div class="flex items-center justify-between border-b border-[var(--border)] px-5 py-4" style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);">
				<h2 id="modal-title" class="text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
				<button type="button" onclick={onclose} class="rounded-xl p-2 text-[var(--text-muted)] transition-[var(--transition)] hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]" aria-label="Close">
					<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
				</button>
			</div>
			<div class="max-h-[70vh] overflow-y-auto p-5">
				{#if children}
					{@render children()}
				{/if}
			</div>
		</div>
	</div>
{/if}
