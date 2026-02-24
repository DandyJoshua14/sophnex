<script lang="ts">
</script>

<svelte:head>
	<title>Add staff – Dashboard</title>
</svelte:head>

<div class="max-w-xl space-y-4">
	<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Add staff</h1>
	<form method="POST" action="?/create" class="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
		<div>
			<label for="full_name" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Full name</label>
			<input id="full_name" name="full_name" type="text" required class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div>
			<label for="role" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Role</label>
			<input id="role" name="role" type="text" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" placeholder="e.g. Developer" />
		</div>
		<div>
			<label for="email" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Email</label>
			<input id="email" name="email" type="email" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div>
			<label for="phone" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Phone</label>
			<input id="phone" name="phone" type="text" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div>
			<label for="salary" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Salary</label>
			<input id="salary" name="salary" type="number" step="0.01" min="0" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div>
			<label for="employment_type" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Employment type</label>
			<select id="employment_type" name="employment_type" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]">
				<option value="full-time">Full-time</option>
				<option value="part-time">Part-time</option>
				<option value="contract">Contract</option>
			</select>
		</div>
		<div>
			<label for="status" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Status</label>
			<select id="status" name="status" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]">
				<option value="active">Active</option>
				<option value="inactive">Inactive</option>
			</select>
		</div>
		<div class="flex gap-2">
			<a href="/dashboard/staff" class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--brand-muted)]">Cancel</a>
			<button type="submit" class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] hover:opacity-95" style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);">Add staff</button>
		</div>
	</form>
</div>
