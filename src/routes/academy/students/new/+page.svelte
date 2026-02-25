<script lang="ts">
	import CurrencyInput from '$lib/components/academy/CurrencyInput.svelte';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Add student – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 max-w-xl">
	<h1 class="text-xl font-bold text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Add student</h1>
	<p class="mt-1 text-sm text-white/70">Register a new student from the dashboard</p>

	<form method="POST" action="?/add" class="mt-6 space-y-5">
		{#if form?.error}
			<div class="rounded-xl bg-[var(--academy-coral)]/20 px-4 py-3 text-sm text-[var(--academy-coral)]" role="alert">{form.error}</div>
		{/if}
		<div>
			<label for="full_name" class="mb-1 block text-sm font-medium text-white/80">Full name</label>
			<input id="full_name" name="full_name" type="text" required class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40" placeholder="John Doe" />
		</div>
		<div>
			<label for="email" class="mb-1 block text-sm font-medium text-white/80">Email</label>
			<input id="email" name="email" type="email" required class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40" placeholder="student@example.com" />
		</div>
		<div>
			<label for="phone" class="mb-1 block text-sm font-medium text-white/80">Phone</label>
			<input id="phone" name="phone" type="tel" class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40" placeholder="+234..." />
		</div>
		<div>
			<label for="course_id" class="mb-1 block text-sm font-medium text-white/80">Course</label>
			<select id="course_id" name="course_id" required class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white transition-colors focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40">
				<option value="">Select a course</option>
				{#each (data.courses ?? []) as c}
					<option value={c.id}>{c.name}</option>
				{/each}
			</select>
		</div>
		<CurrencyInput name="amount_paid" id="amount_paid" value={0} placeholder="0" label="Amount paid (optional, NGN)" />
		<div class="flex gap-3 pt-2">
			<button type="submit" class="academy-btn-primary rounded-xl bg-[var(--academy-coral)] px-5 py-2.5 text-sm font-semibold text-white shadow-lg">Add student</button>
			<a href="/academy/students" class="academy-btn-secondary rounded-xl border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-medium text-white">Cancel</a>
		</div>
	</form>
</div>
