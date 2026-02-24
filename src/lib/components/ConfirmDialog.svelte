<script lang="ts">
	interface Props {
		open: boolean;
		title: string;
		message: string;
		confirmLabel?: string;
		cancelLabel?: string;
		danger?: boolean;
		onconfirm: () => void;
		oncancel: () => void;
	}

	let {
		open,
		title,
		message,
		confirmLabel = 'Confirm',
		cancelLabel = 'Cancel',
		danger = false,
		onconfirm,
		oncancel
	}: Props = $props();
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
		<div role="button" tabindex="-1" class="fixed inset-0 bg-black/40 backdrop-blur-sm" aria-label="Cancel" onclick={oncancel} onkeydown={(e) => e.key === 'Escape' && oncancel()}></div>
		<div class="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5 shadow-[var(--shadow-lg)]">
			<h3 class="text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
			<p class="mt-2 text-sm text-[var(--text-secondary)]">{message}</p>
			<div class="mt-5 flex justify-end gap-2">
				<button
					type="button"
					onclick={oncancel}
					class="rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]"
				>
					{cancelLabel}
				</button>
				<button
					type="button"
					onclick={() => { onconfirm(); oncancel(); }}
					class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] {danger ? 'bg-red-600 hover:bg-red-700' : ''}"
					style={danger ? '' : 'background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);'}
				>
					{confirmLabel}
				</button>
			</div>
		</div>
	</div>
{/if}
