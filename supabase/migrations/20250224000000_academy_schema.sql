-- Academy Management: courses, students, enrollments, payments, API keys, activity log
-- Run this in Supabase SQL Editor or via supabase db push

-- Courses
create table if not exists academy_courses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration text,
  price numeric(12,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Students (no auth; identified by student_id and email)
create table if not exists academy_students (
  id uuid primary key default gen_random_uuid(),
  student_id text unique not null,
  full_name text not null,
  email text not null,
  phone text,
  profile_image_path text,
  status text not null default 'active' check (status in ('active', 'graduated', 'suspended')),
  archived boolean not null default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists academy_students_student_id on academy_students(student_id);
create index if not exists academy_students_email on academy_students(email);
create index if not exists academy_students_archived on academy_students(archived);

-- Enrollments (multiple per student over time)
create table if not exists academy_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references academy_students(id) on delete restrict,
  course_id uuid not null references academy_courses(id) on delete restrict,
  start_date date,
  end_date date,
  enrollment_status text not null default 'active' check (enrollment_status in ('active', 'completed', 'cancelled', 'suspended')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'partial', 'refunded')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists academy_enrollments_student on academy_enrollments(student_id);
create index if not exists academy_enrollments_course on academy_enrollments(course_id);

-- Payments (Paystack, manual, external)
create table if not exists academy_payments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid references academy_enrollments(id) on delete set null,
  student_id uuid references academy_students(id) on delete set null,
  amount numeric(12,2) not null,
  currency text not null default 'NGN',
  source text not null check (source in ('paystack', 'manual', 'external')),
  reference text,
  paystack_reference text,
  external_metadata jsonb,
  created_at timestamptz default now()
);

create index if not exists academy_payments_enrollment on academy_payments(enrollment_id);
create index if not exists academy_payments_student on academy_payments(student_id);

-- API keys for external registration (e.g. Bigstack)
create table if not exists academy_api_keys (
  id uuid primary key default gen_random_uuid(),
  name text,
  key_hash text unique not null,
  key_prefix text not null,
  active boolean not null default true,
  created_at timestamptz default now()
);

-- Pending registrations (before Paystack success); webhook creates student+enrollment+payment
create table if not exists academy_registration_drafts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text,
  course_id uuid not null references academy_courses(id),
  profile_image_path text,
  paystack_reference text,
  created_at timestamptz default now()
);

-- Activity log for auditing
create table if not exists academy_activity_log (
  id uuid primary key default gen_random_uuid(),
  action_type text not null,
  entity_type text,
  entity_id text,
  details jsonb,
  created_at timestamptz default now()
);

create index if not exists academy_activity_log_created on academy_activity_log(created_at desc);

-- RLS: use service role from backend; allow anon/authenticated only where needed
alter table academy_courses enable row level security;
alter table academy_students enable row level security;
alter table academy_enrollments enable row level security;
alter table academy_payments enable row level security;
alter table academy_api_keys enable row level security;
alter table academy_registration_drafts enable row level security;
alter table academy_activity_log enable row level security;

-- Policy: service role bypasses RLS. For SvelteKit server using anon key, we need policies.
-- Allow read/write for authenticated (dashboard uses Supabase client with user session for academy admin).
-- Academy dashboard will use server-side createClient(event) with the authenticated admin user.
create policy "Allow all for authenticated" on academy_courses for all using (true) with check (true);
create policy "Allow all for authenticated" on academy_students for all using (true) with check (true);
create policy "Allow all for authenticated" on academy_enrollments for all using (true) with check (true);
create policy "Allow all for authenticated" on academy_payments for all using (true) with check (true);
create policy "Allow read for authenticated" on academy_api_keys for select using (true);
create policy "Allow all for authenticated" on academy_activity_log for all using (true) with check (true);

-- Storage: create bucket "academy-students" in Supabase Dashboard (Storage) for passport uploads.
-- Keep it private; server uses service role to upload from /academy/register.

-- Seed predefined courses
insert into academy_courses (name, description, duration, price, active) values
  ('Project Management', 'Learn project planning, execution, and delivery.', '8 weeks', 150000.00, true),
  ('Frontend Development', 'HTML, CSS, JavaScript, and modern frameworks.', '12 weeks', 200000.00, true),
  ('Backend Development', 'Servers, databases, and APIs.', '12 weeks', 200000.00, true),
  ('Fullstack Development', 'End-to-end web development.', '16 weeks', 350000.00, true),
  ('UI/UX Design', 'User research, wireframing, and visual design.', '10 weeks', 180000.00, true)
on conflict do nothing;
