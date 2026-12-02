import { createClient } from '$lib/supabase/server';
import { updateProjectStaff, removeProjectStaff, getProjectStaff } from '$lib/db/projectStaff';
import { getProjectById } from '$lib/db/projects';
import { logActivity } from '$lib/db/activityLogs';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Gate every mutation: signed-in writer of the active org, assignment belongs to this project. */
async function authorize(
	event: Parameters<RequestHandler>[0],
	projectId: string,
	assignmentId: string
): Promise<{ supabase: ReturnType<typeof createClient>; error?: ReturnType<typeof json> }> {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user)
		return {
			supabase,
			error: json({ error: 'Sign in to manage project staff.' }, { status: 401 })
		};
	const memberships = await getUserMemberships(supabase, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
		return {
			supabase,
			error: json({ error: 'Your role cannot manage project staff.' }, { status: 403 })
		};
	}
	const project = await getProjectById(supabase, projectId).catch(() => null);
	if (!project) return { supabase, error: json({ error: 'Project not found.' }, { status: 404 }) };
	const projectOrg = (project as { org_id?: string | null }).org_id ?? null;
	if (projectOrg && projectOrg !== activeOrgId) {
		return {
			supabase,
			error: json({ error: 'Project belongs to another organisation.' }, { status: 403 })
		};
	}
	const assignments = await getProjectStaff(supabase, projectId).catch(() => []);
	if (!assignments.some((a) => a.id === assignmentId)) {
		return {
			supabase,
			error: json({ error: 'Assignment not found on this project.' }, { status: 404 })
		};
	}
	return { supabase };
}

export const PATCH: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const assignmentId = event.params.assignmentId;
	if (!projectId || !assignmentId) return json({ error: 'Missing id' }, { status: 400 });
	let body: { role?: string; hourly_rate?: number };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}

	const { supabase, error: authError } = await authorize(event, projectId, assignmentId);
	if (authError) return authError;
	const { error } = await updateProjectStaff(supabase, assignmentId, {
		role: body.role,
		hourly_rate: body.hourly_rate
	});
	if (error) {
		console.error(error);
		return json({ error: friendlyError(error, 'Failed to update') }, { status: 500 });
	}
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'updated',
		entity_type: 'project_staff',
		entity_id: assignmentId,
		details: body
	});
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const assignmentId = event.params.assignmentId;
	if (!projectId || !assignmentId) return json({ error: 'Missing id' }, { status: 400 });

	const { supabase, error: authError } = await authorize(event, projectId, assignmentId);
	if (authError) return authError;
	const { error } = await removeProjectStaff(supabase, assignmentId);
	if (error) {
		console.error(error);
		return json({ error: friendlyError(error, 'Failed to remove') }, { status: 500 });
	}
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'deleted',
		entity_type: 'project_staff',
		entity_id: assignmentId
	});
	return json({ ok: true });
};
