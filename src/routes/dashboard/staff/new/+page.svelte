<script lang="ts">
	/** Format numeric string with commas (e.g. 1000000 → 1,000,000); allows one decimal part. */
	function formatSalaryDisplay(val: string): string {
		const cleaned = val.replace(/[^\d.]/g, '');
		const parts = cleaned.split('.');
		const intPart = (parts[0] ?? '').replace(/^0+(?=\d)/, '') || '0';
		const decPart = parts[1];
		const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
		if (decPart !== undefined) return formattedInt + '.' + decPart.slice(0, 2);
		return formattedInt;
	}

	let salaryDisplay = $state('');
	let salaryInputEl: HTMLInputElement;

	function onSalaryInput() {
		if (!salaryInputEl) return;
		const raw = salaryInputEl.value.replace(/,/g, '');
		const allowed = raw.replace(/[^\d.]/g, '');
		const parts = allowed.split('.');
		const intPart = parts[0] ?? '';
		const decPart = parts.length > 1 ? '.' + (parts[1] ?? '').slice(0, 2) : '';
		const normalized = intPart + decPart;
		salaryDisplay = formatSalaryDisplay(normalized);
		salaryInputEl.value = salaryDisplay;
	}

	let { data } = $props();
</script>

<svelte:head>
	<title>Add staff – Dashboard</title>
</svelte:head>

<div class="max-w-xl space-y-4">
	<div class="flex items-center gap-3">
		<a
			href="/dashboard/staff"
			class="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--brand-muted)] hover:text-[var(--text-primary)]"
			aria-label="Back to staff">←</a
		>
		<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Add staff</h1>
	</div>
	<form
		method="POST"
		action="?/create"
		data-tour="record-form"
		class="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]"
	>
		<div>
			<label for="full_name" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Full name</label
			>
			<input
				id="full_name"
				name="full_name"
				type="text"
				required
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			/>
		</div>
		<div>
			<label for="role" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Role</label
			>
			<input
				id="role"
				name="role"
				type="text"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
				placeholder="e.g. Developer"
			/>
		</div>
		<div>
			<label for="email" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Email</label
			>
			<input
				id="email"
				name="email"
				type="email"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			/>
		</div>
		<div>
			<label for="phone" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Phone</label
			>
			<input
				id="phone"
				name="phone"
				type="text"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			/>
		</div>
		<div>
			<label
				for="whatsapp_number"
				class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>WhatsApp number (payment alerts)</label
			>
			<input
				id="whatsapp_number"
				name="whatsapp_number"
				type="tel"
				inputmode="tel"
				placeholder="e.g. 0803 123 4567"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			/>
			<p class="mt-1 text-xs text-[var(--text-muted)]">
				Gets instant WhatsApp alerts when payments land on this shop's terminals.
			</p>
		</div>
		<div>
			<label for="salary" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Salary</label
			>
			<input
				id="salary"
				bind:this={salaryInputEl}
				name="salary"
				type="text"
				inputmode="decimal"
				autocomplete="off"
				placeholder="0"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm tabular-nums shadow-[var(--shadow-sm)]"
				oninput={onSalaryInput}
			/>
			<p class="mt-1 text-xs text-[var(--text-muted)]">Commas are added as you type.</p>
		</div>
		<div>
			<label
				for="employment_type"
				class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Employment type</label
			>
			<select
				id="employment_type"
				name="employment_type"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			>
				<option value="full-time">Full-time</option>
				<option value="part-time">Part-time</option>
				<option value="contract">Contract</option>
			</select>
		</div>
		<div>
			<label for="status" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Status</label
			>
			<select
				id="status"
				name="status"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			>
				<option value="active">Active</option>
				<option value="inactive">Inactive</option>
			</select>
		</div>
		{#if data.canAssignShop}
			<fieldset>
				<legend class="mb-1 text-sm font-medium text-[var(--text-secondary)]"
					>Shops (tick all that apply — limits which terminals they can use)</legend
				>
				<div
					class="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 shadow-[var(--shadow-sm)]"
				>
					{#each data.branches ?? [] as b (b.id)}
						<label class="flex items-center gap-2 text-sm text-[var(--text-primary)]">
							<input type="checkbox" name="branch_ids" value={b.id} class="h-4 w-4 rounded" />
							{b.name}
						</label>
					{:else}
						<p class="text-sm text-[var(--text-muted)]">No shops yet — add a branch first.</p>
					{/each}
				</div>
			</fieldset>
		{/if}
		<div class="flex gap-2">
			<a
				href="/dashboard/staff"
				class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--brand-muted)]"
				>Cancel</a
			>
			<button
				type="submit"
				class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] hover:opacity-95"
				style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>Add staff</button
			>
		</div>
	</form>
</div>
