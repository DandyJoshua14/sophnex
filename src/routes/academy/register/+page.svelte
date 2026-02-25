<script lang="ts">
	let { data, form } = $props();
</script>

<svelte:head>
	<title>Register – Sophnex Academy</title>
</svelte:head>

<div class="mx-auto max-w-xl py-8">
	<div class="rounded-2xl border border-white/10 p-6 sm:p-8" style="background: var(--academy-card);">
		<div class="mb-6 flex justify-center">
			<img src="/academy/logo.png" alt="Sophnex Academy" class="h-10 w-auto" />
		</div>
		<h1 class="text-center text-xl font-bold text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Student Registration</h1>
		<p class="mt-2 text-center text-sm text-white/70">Create your academy account and select a course.</p>

		{#if form?.message}
			<div class="mt-4 rounded-xl bg-[var(--academy-aqua)]/20 px-4 py-3 text-sm text-[var(--academy-aqua)]">
				{form.message}
			</div>
		{/if}
		{#if form?.error}
			<div class="mt-4 rounded-xl bg-[var(--academy-coral)]/20 px-4 py-3 text-sm text-[var(--academy-coral)]">
				{form.error}
			</div>
		{/if}

		<form method="POST" action="?/register" class="mt-6 space-y-4" enctype="multipart/form-data">
			<div>
				<label for="full_name" class="mb-1 block text-sm font-medium text-white/80">Full name</label>
				<input id="full_name" name="full_name" type="text" required class="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 focus:border-[var(--academy-steel)] focus:outline-none focus:ring-1 focus:ring-[var(--academy-steel)]" placeholder="John Doe" />
			</div>
			<div>
				<label for="email" class="mb-1 block text-sm font-medium text-white/80">Email</label>
				<input id="email" name="email" type="email" required class="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 focus:border-[var(--academy-steel)] focus:outline-none focus:ring-1 focus:ring-[var(--academy-steel)]" placeholder="you@example.com" />
			</div>
			<div>
				<label for="phone" class="mb-1 block text-sm font-medium text-white/80">Phone</label>
				<input id="phone" name="phone" type="tel" class="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white placeholder-white/40 focus:border-[var(--academy-steel)] focus:outline-none focus:ring-1 focus:ring-[var(--academy-steel)]" placeholder="+234..." />
			</div>
			<div>
				<label for="course_id" class="mb-1 block text-sm font-medium text-white/80">Course</label>
				<select id="course_id" name="course_id" required class="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white focus:border-[var(--academy-steel)] focus:outline-none focus:ring-1 focus:ring-[var(--academy-steel)]">
					<option value="">Select a course</option>
					{#each (data.courses ?? []) as c}
						<option value={c.id}>{c.name}</option>
					{/each}
				</select>
			</div>
			<div>
				<label for="passport_photo" class="mb-1 block text-sm font-medium text-white/80">Passport photograph</label>
				<input id="passport_photo" name="passport_photo" type="file" accept="image/*" class="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-white file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--academy-steel)] file:px-3 file:py-1.5 file:text-sm file:text-white" />
			</div>
			<button type="submit" class="w-full rounded-xl bg-[var(--academy-coral)] px-4 py-3 text-sm font-semibold text-white hover:opacity-95">Submit registration</button>
		</form>
	</div>
</div>
