<script lang="ts">
	export interface ActionItem {
		label: string;
		href?: string;
		onclick?: () => void;
		danger?: boolean;
		icon?: 'view' | 'edit' | 'check' | 'share' | 'trash';
	}

	interface Props {
		actions: ActionItem[];
		/** Optional class for the trigger button container */
		class?: string;
	}

	let { actions, class: className = '' }: Props = $props();
	let open = $state(false);
	let triggerEl: HTMLButtonElement | null = null;
	let popoverStyle = $state({ top: '0px', left: '0px' });

	function updatePosition() {
		if (!triggerEl || typeof document === 'undefined') return;
		const rect = triggerEl.getBoundingClientRect();
		const minWidth = 160;
		popoverStyle = {
			top: `${rect.bottom + 4}px`,
			left: `${Math.max(8, rect.right - minWidth)}px`
		};
	}

	function close() {
		open = false;
	}

	function toggle() {
		open = !open;
		if (open) updatePosition();
	}
</script>

<div class="relative inline-block {className}">
	<button
		bind:this={triggerEl}
		type="button"
		onclick={toggle}
		class="rounded-lg p-2 text-[var(--text-muted)] transition-[var(--transition)] hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]"
		aria-label="Actions"
		aria-expanded={open}
		aria-haspopup="true"
	>
		<svg class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="12" cy="6" r="1.5" />
			<circle cx="12" cy="12" r="1.5" />
			<circle cx="12" cy="18" r="1.5" />
		</svg>
	</button>
	{#if open}
		<button
			type="button"
			class="fixed inset-0 z-[60]"
			aria-label="Close menu"
			onclick={close}
		></button>
		<!-- Fixed position so popover is not clipped by table overflow -->
		<div
			class="fixed z-[70] min-w-[160px] rounded-xl border border-[var(--border)] bg-white py-1 shadow-[var(--shadow-lg)]"
			role="menu"
			style="top: {popoverStyle.top}; left: {popoverStyle.left};"
		>
			{#each actions as action}
				{#if action.href}
					<a
						href={action.href}
						role="menuitem"
						class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-[var(--transition)] {action.danger ? 'text-red-600 hover:bg-red-50' : 'text-[var(--text-primary)] hover:bg-[var(--brand-muted)]'}"
						onclick={close}
					>
						{#if action.icon === 'view'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
						{:else if action.icon === 'edit'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
						{:else if action.icon === 'share'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
						{:else if action.icon === 'trash'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
						{/if}
						{action.label}
					</a>
				{:else}
					<button
						type="button"
						role="menuitem"
						class="flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-[var(--transition)] {action.danger ? 'text-red-600 hover:bg-red-50' : action.label === 'Mark paid' ? 'text-emerald-700 hover:bg-emerald-50' : 'text-[var(--text-primary)] hover:bg-[var(--brand-muted)]'}"
						onclick={() => { action.onclick?.(); close(); }}
					>
						{#if action.icon === 'check'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
						{:else if action.icon === 'share'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" /></svg>
						{:else if action.icon === 'trash'}
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
						{/if}
						{action.label}
					</button>
				{/if}
			{/each}
		</div>
	{/if}
</div>
