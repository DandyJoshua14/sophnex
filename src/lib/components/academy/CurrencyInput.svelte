<script lang="ts">
	import { formatCurrencyDisplay } from '$lib/academy/format';

	interface Props {
		name: string;
		id?: string;
		value?: number;
		placeholder?: string;
		min?: number;
		step?: number;
		label?: string;
		required?: boolean;
		class?: string;
	}

	let {
		name,
		id = name,
		value = 0,
		placeholder = '0',
		min = 0,
		step = 0.01,
		label,
		required = false,
		class: className = ''
	}: Props = $props();

	let current = $state(isFinite(value) && value >= 0 ? value : 0);
	let synced = $state(false);

	function handleInput(e: Event) {
		const t = (e.target as HTMLInputElement);
		const v = t.value === '' ? 0 : Number(t.value);
		current = Number.isNaN(v) ? 0 : Math.max(min, v);
	}

	$effect(() => {
		const v = value ?? 0;
		if (!synced && isFinite(v) && v >= 0) {
			current = v;
			synced = true;
		}
	});
</script>

<div class="academy-currency-input {className}">
	{#if label}
		<label for={id} class="mb-1 block text-sm font-medium text-white/80">{label}</label>
	{/if}
	<input
		{id}
		{name}
		type="number"
		{min}
		{step}
		{placeholder}
		{required}
		value={current}
		oninput={handleInput}
		class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40"
	/>
	<p class="mt-1.5 min-h-[1.25rem] text-sm text-white/60 tabular-nums" aria-live="polite">
		{formatCurrencyDisplay(current)}
	</p>
</div>
