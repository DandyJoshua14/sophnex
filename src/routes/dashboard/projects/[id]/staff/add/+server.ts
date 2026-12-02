import { createClient } from '$lib/supabase/server';
import { addProjectStaff } from '$lib/db/projectStaff';
import { getProjectById } from '$lib/db/projects';
import { logActivity } from '$lib/db/activityLogs';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });
	let body: { staff_id: string; role?: string; hourly_rate?: number };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}
	if (!body.staff_id) return json({ error: 'staff_id required' }, { status: 400 });

	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to assign staff.' }, { status: 401 });
	const memberships = await getUserMemberships(supabase, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
		return json({ error: 'Your role cannot assign staff.' }, { status: 403 });
	}
	const project = await getProjectById(supabase, projectId).catch(() => null);
	if (!project) return json({ error: 'Project not found.' }, { status: 404 });
	const projectOrg = (project as { org_id?: string | null }).org_id ?? null;
	if (projectOrg && projectOrg !== activeOrgId) {
		return json({ error: 'Project belongs to another organisation.' }, { status: 403 });
	}

	const { id, error } = await addProjectStaff(supabase, {
		project_id: projectId,
		staff_id: body.staff_id,
		role: body.role,
		hourly_rate: body.hourly_rate
	});
	if (error) {
		const code = (error as { code?: string }).code;
		if (code === '23505') {
			return json({ error: 'Staff is already assigned to this project.' }, { status: 409 });
		}
		if (code === '23503') {
			return json({ error: 'Staff member not found.' }, { status: 404 });
		}
		console.error(error);
		return json({ error: friendlyError(error, 'Failed to add staff') }, { status: 500 });
	}
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'created',
		entity_type: 'project_staff',
		entity_id: id ?? undefined,
		details: { staff_id: body.staff_id, role: body.role }
	});
	return json({ id });
};
