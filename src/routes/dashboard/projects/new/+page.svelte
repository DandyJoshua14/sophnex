<script lang="ts">
</script>

<svelte:head>
	<title>New project – Dashboard</title>
</svelte:head>

<div class="max-w-xl space-y-4">
	<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">New project</h1>
	<form method="POST" action="?/create" data-tour="record-form" class="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
		<div>
			<label for="name" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Project name</label>
			<input id="name" name="name" type="text" required class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div>
			<label for="client_name" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Client</label>
			<input id="client_name" name="client_name" type="text" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div>
			<label for="description" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Description</label>
			<textarea id="description" name="description" rows="3" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"></textarea>
		</div>
		<div>
			<label for="status" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Status</label>
			<select id="status" name="status" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]">
				<option value="planning">Planning</option>
				<option value="ongoing">Ongoing</option>
				<option value="completed">Completed</option>
				<option value="on-hold">On hold</option>
			</select>
		</div>
		<div>
			<label for="budget" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Budget</label>
			<input id="budget" name="budget" type="number" step="0.01" min="0" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
		</div>
		<div class="grid grid-cols-2 gap-4">
			<div>
				<label for="start_date" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Start date</label>
				<input id="start_date" name="start_date" type="date" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
			</div>
			<div>
				<label for="due_date" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Due date</label>
				<input id="due_date" name="due_date" type="date" class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]" />
			</div>
		</div>
		<div class="flex gap-2">
			<a href="/dashboard/projects" class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--brand-muted)]">Cancel</a>
			<button type="submit" class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] hover:opacity-95" style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);">Create project</button>
		</div>
	</form>
</div>
