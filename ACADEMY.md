# Sophnex Academy – Setup

The Academy is a separate dashboard under `/academy/*` with role-based access:

- **sophnexsolutions@gmail.com** – business dashboard only (no access to `/academy`)
- **admin@bigstacktech.com** – academy dashboard only (no access to `/dashboard` or `/invoice`)

## 1. Database

Run the academy migration in Supabase (SQL Editor or `supabase db push`):

- `supabase/migrations/20250224000000_academy_schema.sql`

This creates: `academy_courses`, `academy_students`, `academy_enrollments`, `academy_payments`, `academy_registration_drafts`, `academy_api_keys`, `academy_activity_log`, and seeds 5 predefined courses.

## 2. Storage

In Supabase Dashboard → Storage, create a **private** bucket named **`academy-students`**.  
Passport photos from `/academy/register` are uploaded here via the server (service role).

## 3. Environment

- **SUPABASE_SERVICE_ROLE_KEY** – Required for:
  - Public registration (draft + photo upload)
  - Paystack webhook
  - External register API
- **PAYSTACK_SECRET_KEY** – Optional; when set, the webhook verifies transactions with Paystack before creating the student.

## 4. Logo

Place the academy logo at **`static/academy/logo.png`** (used in the academy sidebar).

## 5. External API (Bigstack)

To allow third-party registrations via `POST /api/academy/external-register`:

1. Insert a row in `academy_api_keys` with:
   - `key_prefix`: first 8 characters of the API key (e.g. `sk_live_`)
   - `key_hash`: optional; for strict validation use a hash of the full key
   - `active`: true
2. Call the API with header: `x-api-key: <your-key>`.

## 6. Paystack (when ready)

- Configure Paystack and set **PAYSTACK_SECRET_KEY**.
- When initializing payment, pass **metadata: { draft_id: "<draft uuid>" }** so the webhook can find the registration draft.
- Set your Paystack webhook URL to: `https://<your-domain>/api/academy/paystack/webhook`.

## Routes

| Path | Auth | Description |
|------|------|-------------|
| `/academy/register` | Public | Student registration form (photo + draft; Paystack later) |
| `/academy/dashboard` | Academy only | Analytics (students, revenue, recent registrations) |
| `/academy/students` | Academy only | List, search, filter, pagination, CSV export |
| `/academy/students/[id]` | Academy only | Profile, QR, ID card, enrollments, payments |
| `/academy/courses` | Academy only | Course list + CRUD (new, edit) |
| `/academy/verify` | Academy only | Verify by student ID (or future QR scan) |
| `POST /api/academy/paystack/webhook` | None (Paystack) | Verify payment, create student + enrollment + payment |
| `POST /api/academy/external-register` | API key | Create student + enrollment (optional payment) |
