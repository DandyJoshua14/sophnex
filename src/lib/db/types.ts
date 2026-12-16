/** Payment row (table: payments) */
export interface PaymentRecord {
	id: string;
	invoice_id: string | null;
	amount: number;
	payment_method: string | null;
	payment_date: string | null;
	notes: string | null;
	created_at: string | null;
}

/** Project row (table: projects) */
export type ProjectStatus = 'planning' | 'ongoing' | 'completed' | 'on-hold';

export interface ProjectRecord {
	id: string;
	name: string | null;
	client_name: string | null;
	description: string | null;
	status: ProjectStatus | null;
	budget: number | null;
	amount_spent: number | null;
	start_date: string | null;
	due_date: string | null;
	created_at: string | null;
	updated_at: string | null;
}

/** Staff row (table: staff) */
export type EmploymentType = 'full-time' | 'part-time' | 'contract';
export type StaffStatus = 'active' | 'inactive';

export interface StaffRecord {
	id: string;
	full_name: string | null;
	role: string | null;
	email: string | null;
	phone: string | null;
	salary: number | null;
	employment_type: EmploymentType | null;
	status: StaffStatus | null;
	org_id?: string | null;
	branch_id?: string | null;
	whatsapp_number?: string | null;
	created_at: string | null;
}

/** project_staff: assignment of staff to project with role and hourly rate */
export interface ProjectStaffRecord {
	id: string;
	project_id: string;
	staff_id: string;
	role: string | null;
	hourly_rate: number | null;
	created_at: string | null;
}

/** tasks: project tasks with assignment and status */
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

export interface TaskRecord {
	id: string;
	project_id: string;
	title: string;
	description: string | null;
	status: TaskStatus | null;
	assigned_to: string | null;
	due_date: string | null;
	created_at: string | null;
	updated_at: string | null;
}

/** project_expenses: expenses with optional receipt */
export interface ProjectExpenseRecord {
	id: string;
	project_id: string;
	amount: number;
	category: string | null;
	description: string | null;
	receipt_url: string | null;
	created_at: string | null;
}

/** project_calls: scheduled calls (call_date + call_time, optional scheduled_by) */
export interface ProjectCallRecord {
	id: string;
	project_id: string;
	scheduled_by: string | null;
	call_date: string;
	call_time: string;
	duration_minutes: number | null;
	agenda: string | null;
	meeting_link: string | null;
	client_phone: string | null;
	status: string | null;
	created_at: string | null;
}

/** project_financial_summary: view */
export interface ProjectFinancialSummary {
	project_id: string;
	total_invoiced: number | null;
	total_received: number | null;
	total_expenses: number | null;
	net_profit: number | null;
	budget: number | null;
}

/** activity_logs: audit trail */
export interface ActivityLogRecord {
	id: string;
	project_id: string;
	action_type: string;
	entity_type: string;
	entity_id: string | null;
	details: Record<string, unknown> | null;
	created_at: string | null;
}
