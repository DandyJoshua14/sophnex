<script lang="ts">
	import CurrencyInput from '$lib/components/academy/CurrencyInput.svelte';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Edit Course – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 max-w-2xl">
	<h1 class="text-xl font-bold text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Edit Course</h1>
	<p class="mt-1 text-sm text-white/70">{data.course?.name}</p>

	<form method="POST" action="?/update" class="mt-6 space-y-5">
		{#if form?.error}
			<p class="rounded-xl bg-[var(--academy-coral)]/20 px-4 py-3 text-sm text-[var(--academy-coral)]" role="alert">{form.error}</p>
		{/if}
		<div>
			<label for="name" class="mb-1 block text-sm font-medium text-white/80">Name</label>
			<input id="name" name="name" type="text" required value={data.course?.name ?? ''} class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40" />
		</div>
		<div>
			<label for="description" class="mb-1 block text-sm font-medium text-white/80">Description</label>
			<textarea id="description" name="description" rows="3" class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40">{(data.course?.description ?? '')}</textarea>
		</div>
		<div>
			<label for="duration" class="mb-1 block text-sm font-medium text-white/80">Duration</label>
			<input id="duration" name="duration" type="text" value={data.course?.duration ?? ''} class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40" />
		</div>
		<CurrencyInput name="price" id="price" value={data.course?.price ?? 0} label="Price (NGN)" />
		<div class="flex items-center gap-3">
			<input id="active" name="active" type="checkbox" checked={data.course?.active ?? true} class="academy-checkbox rounded border-white/20 bg-white/5 text-[var(--academy-steel)]" />
			<label for="active" class="text-sm text-white/80">Active (visible to students)</label>
		</div>
		<div class="flex gap-3 pt-2">
			<button type="submit" class="academy-btn-primary rounded-xl bg-[var(--academy-coral)] px-5 py-2.5 text-sm font-semibold text-white shadow-lg">Save changes</button>
			<a href="/academy/courses" class="academy-btn-secondary rounded-xl border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-medium text-white">Cancel</a>
		</div>
	</form>
</div>
