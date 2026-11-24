# AGENTS.md --- SophNex Lead Collection & Outreach System

This file is shared project guidance for the SophNex Lead Collector
Chrome extension and the BizOne dashboard. Read it before
making changes in either project.

## 1. System overview

SophNex is building a two-part business lead collection and outreach
system:

1.  **SophNex Lead Collector --- Chrome extension (this repository):**
    discovers and saves publicly available business contact details from
    the business website currently open in Chrome.
2.  **BizOne --- dashboard web application (separate project in a
    separate folder):** reads and manages collected leads, supports
    research and AI-assisted personalised email drafting, and provides an
    approval-controlled workflow for sending outreach through Brevo.

The two projects cannot access each other's code or files. Their only
shared surface is the lead data described in section 3. Never add a
cross-project import, shared file, or build dependency between them.

Data flow on the shared table is two-way within the one Supabase project
they both use: this extension collects and saves leads; BizOne reads them
(live, via a Realtime subscription on `marketing_list`) and modifies them
for its own purposes — such as tracking people called, emailed, or met
with, plus outreach status. BizOne also uses the same Supabase project
for many other features outside lead collection.

The two applications share the same lead data. The dashboard reads the
Supabase table:

`public.marketing_list`

The extension saves to that table when `VITE_DB_TYPE=supabase`, or to a
mirrored MongoDB collection (same field names) over HTTPS when
`VITE_DB_TYPE=mongo`. The backend is selected at build time — see
section 4 and the extension README.

The extension is the lead-capture tool. The dashboard is the
lead-management and outreach workspace.

Do not merge these responsibilities or build the same feature in both
applications.

## 2. Current implementation status and boundaries

### Chrome extension

The extension:

-   Runs as a Chrome Manifest V3 extension.
-   Auto-scans completed page loads (ordinary business websites, the open
    Maps business listing, the open LinkedIn company page) through a strict
    cleaning gate and saves qualifying leads without requiring a click; the
    popup keeps a manual Scan & Save button plus a recent-activity log.
-   Extracts publicly available business name, category, website, email,
    phone, and available location details.
-   Saves the lead directly to the configured backend — Supabase
    `public.marketing_list` (project URL + publishable key) or the mirrored
    MongoDB collection (HTTPS JSON API) — selected at build time by
    `VITE_DB_TYPE`.
-   Checks for duplicates and avoids creating repeated records.
-   Shows a compact result in its popup.
-   Requires a stored BizOne organisation ID before any save and tags
    every insert with it (`created_by`).
-   Does not require Supabase Auth. RLS is enabled on
    `public.marketing_list` with least-privilege policies for the anonymous
    role (see the `supabase/` setup scripts); never change security
    settings without explicit approval.

The extension is not a dashboard. It must not contain lead-management
tables, analytics, AI research, email composition, campaign management,
or email sending.

When working in the dashboard project, treat the extension as the
upstream lead-capture application. Do not assume a feature has been
implemented merely because it is described here: inspect the extension
repository or its README/source if you need to verify actual behaviour.
Conversely, when working here, treat BizOne as a black box across the
shared database — read its data, never its files.

### BizOne dashboard (separate project)

The dashboard is the planned destination for leads collected by the
extension. Its intended responsibilities include:
-   Reading records from `public.marketing_list` live via a Realtime
    subscription (`postgres_changes` on INSERT and UPDATE), plus searching,
    filtering, sorting, and managing leads.
-   Showing available business contact information and the source
    website/page.
-   Tracking outreach progress and lead status — including who has been
    called, emailed, or met with — by modifying lead records via
    `contact_status` and the `contact_*` tracking columns.
-   Researching a business using its saved website URL and other
    available lead data.
-   Using the user's OpenCode Go API access, with **DeepSeek V4.1
    Flash** as the intended model, to generate personalised email drafts
    grounded in the business's actual website content.
-   Allowing a human to review and edit generated drafts before sending.
-   Sending only approved outreach through Brevo, using the configured
    Brevo sending method (SMTP or API as the implementation requires).
-   Recording relevant draft, approval, send, and follow-up information
    in an appropriate database structure.

These are dashboard responsibilities, not extension responsibilities.
Implement them only when explicitly requested and after inspecting the
existing dashboard and database.

## 3. Shared data contract

The extension and dashboard must agree on the meaning of shared lead
fields. Inspect the real Supabase schema before relying on any field or
changing it.

The existing table is expected to contain fields such as:

-   `id`
-   `business_name`
-   `business_category`
-   `website_url`
-   `phone_number`
-   `city`
-   `country`
-   `email`
-   `email_status`
-   `source_url`
-   `source_platform`
-   `collection_method`
-   `marketing_consent`
-   `consent_source`
-   `consent_at`
-   `unsubscribed_at`
-   `lead_status`
-   `contact_status`
-   `last_contacted_at`
-   `last_contact_channel`
-   `contact_count`
-   `notes`
-   `created_by` — BizOne organisation UUID, written by the extension on every insert
-   `created_at`
-   `updated_at`

This is a working field inventory, not a guarantee that every column
exists, is nullable, or has a default. Inspect the live schema or the
supplied migrations before writing queries.

### Extension defaults

Where the corresponding columns exist, the extension should use:

-   `email_status = 'unverified'`
-   `marketing_consent = false`
-   `source_platform` = one of `'Website'`, `'Google Maps'`, `'LinkedIn'`,
    `'Google Search'`
-   `collection_method = 'Chrome Extension'`
-   `lead_status = 'new'`

`email` is nullable (fresh setups create it that way; older projects need
the approved `DROP NOT NULL` migration). Never infer or fabricate consent.

### BizOne outreach tracking (dashboard-owned, extension never writes)

-   `contact_status` text `NOT NULL DEFAULT 'Not Contacted'` — convention:
    `'Not Contacted'` → `'Contacted'`, plus any further values BizOne
    defines. Free text (no CHECK) so the workflow can grow without
    another migration.
-   `last_contacted_at` timestamptz nullable — when last contacted.
-   `last_contact_channel` text nullable — e.g. `'call'`, `'email'`, `'meeting'`.
-   `contact_count` integer `NOT NULL DEFAULT 0` — outreach attempts.
-   Indexed on `contact_status` for dashboard filtering.
-   The extension relies on these defaults on insert and never writes
    them during enrichment. Canonical migration:
    `supabase/marketing_list_contact_tracking.sql` (also sets
    `REPLICA IDENTITY FULL` for Realtime UPDATE payloads).

### Organisation tagging (extension writes, BizOne reads)

Every lead is mapped to a BizOne organisation via `created_by`:

-   The user pastes their BizOne organisation UUID once in the popup
    (runtime setting in `chrome.storage.local` — never a baked env var,
    never sent to any page). UUID format is validated; anything else is
    rejected.
-   The extension refuses to save without a stored org ID and tags every
    insert — including person-context rows — with it. `created_by` is
    never updated afterwards.
-   BizOne filters and groups leads by `created_by` (indexed via
    `marketing_list_created_by_idx`).
-   Trust-based by design: anyone holding the backend credentials could
    paste any UUID, which matches the current anonymous-key prototype
    posture. Supabase Auth with org-scoped RLS is the later hardening
    step — do not build it until explicitly requested.

### Data quality and duplicate handling

-   Normalize email addresses for comparison.
-   Normalize website hostnames/URLs carefully for comparison while
    preserving the original useful source URL.
-   Preserve phone country codes; do not invent them.
-   Do not replace useful existing values with empty or lower-quality
    extracted values.
-   Do not overwrite consent, unsubscribe, or outreach state during
    duplicate enrichment.
-   Do not assume an expression-based unique index such as
    `lower(email)` can be targeted using `onConflict: 'email'`.
-   Handle records without email addresses using website URL and, where
    appropriate, business name plus phone.
-   If a match is ambiguous, avoid destructive updates and report it.

### Field ownership on the shared table

The extension writes contact fields on insert and fill-only enrichment
(`business_name`, `business_category`, `website_url`, `phone_number`,
`city`, `country`, `email`, plus `notes` for Maps place-id / person-context
lines). `created_by` is also extension-written (organisation tag on
insert, never updated). BizOne owns everything else: outreach status
(`contact_status`, `last_contacted_at`, `last_contact_channel`,
`contact_count`), called/emailed/met tracking, consent, and unsubscribe
state. Neither side overwrites the other's fields with empty or
lower-quality values.

BizOne reads `marketing_list` through a Realtime subscription. For UPDATE
events to replicate reliably, the table should carry
`REPLICA IDENTITY FULL` (apply with explicit approval; inserts replicate
without it).

## 4. Supabase and security assumptions

The current project setup has RLS enabled on `public.marketing_list`,
with `SELECT`, `INSERT` and `UPDATE` grants plus three least-privilege
policies for the anonymous role (duplicate-check reads, new-lead inserts,
fill-only enrichment updates). The extension is intended to use:

-   `VITE_SUPABASE_URL`
-   `VITE_SUPABASE_PUBLISHABLE_KEY`

No service-role or secret key may be included in the extension or
browser frontend. The canonical setup lives in the `supabase/` scripts
(`marketing_list_full_setup.sql` for fresh projects).

### Dual-database support (extension only)

The extension can save to either Supabase (`public.marketing_list`) or
MongoDB, selected at build time by `VITE_DB_TYPE` (`supabase` or `mongo`).
Both backends store the same field names and run the identical
duplicate-detection and fill-only-enrichment logic through a shared store
interface. The MongoDB path talks only to a configured HTTPS JSON API
(`POST /find`, `/insertOne`, `/updateOne`); a raw MongoDB connection
string can never be used from a browser extension and must never be baked
into a build. Whichever backend is selected, its origin is the sole host
permission and its credentials stay in the extension's own context, never
in page scripts.

Do not add Supabase Auth to the extension unless explicitly requested.
Do not alter RLS policies, grants, or other database security settings
without explicit approval.

A publishable key is designed to be used in client applications; it is
not a secret and does not itself protect data. The table is protected by
default-deny RLS with a narrow anonymous-role exception (see the
`supabase/` setup scripts). Treat the current configuration as a
development/prototype arrangement, not a production security boundary,
and recommend tighter policies before production — but never silently
change the setup.

For the dashboard, never expose a service-role key, secret key, OpenCode
Go API key, or Brevo credentials in browser code. Any privileged
database operation, AI request, or email send must be handled by a
properly secured server-side component. Inspect the dashboard's actual
deployment architecture before choosing that component.

## 5. AI-assisted business research and email drafting --- dashboard only

The intended AI workflow is:

1.  A user selects a lead in the dashboard.
2.  The dashboard obtains the saved `website_url` and other lead
    details.
3.  A server-side process retrieves relevant public business pages, such
    as the homepage, about, services, menu, and contact pages, where
    accessible.
4.  It extracts a concise evidence summary and retains the URLs used.
5.  It sends the business facts and SophNex's outreach context to the
    configured OpenCode Go model.
6.  The model generates a relevant subject line and email body.
7.  The dashboard presents the draft for human review and editing.
8.  Only after explicit approval may the system send the message through
    Brevo.
9.  The system records the outcome and relevant timestamps.

Model/provider context:

-   Provider access: OpenCode Go.
-   Intended model: DeepSeek V4.1 Flash.
-   Keep the API key server-side.
-   Confirm the current OpenCode Go API endpoint, request format, model
    identifier, and usage limits from the provider's current
    documentation or the user's supplied configuration. Do not guess
    endpoints or model IDs.
-   Do not assume the coding agent's own runtime is automatically
    available to the deployed dashboard as an inference API.

AI quality rules:

-   Do not invent facts about a business.
-   Base personalisation on retrieved evidence and saved lead data.
-   If the website is inaccessible or provides insufficient information,
    say so and generate a conservative draft or ask for human input.
-   Retain source URLs and a short research summary so the user can
    verify personalisation.
-   Avoid generic flattery and false claims that SophNex has visited,
    contacted, or worked with the business.
-   Generate drafts; never send automatically.

## 6. Brevo and outreach rules --- dashboard only

Brevo is the intended email delivery service. The dashboard may use the
configured Brevo SMTP or API integration, depending on the chosen
architecture.

-   Never put SMTP credentials or Brevo API keys in extension code or
    browser-visible frontend code.
-   Do not automatically add every scraped address to a marketing list.
-   A publicly visible email address is not proof of marketing consent.
-   Keep consent false unless valid consent is separately obtained and
    recorded.
-   Respect unsubscribe information and applicable email/marketing
    requirements.
-   Require an explicit human approval action before sending generated
    outreach.
-   Record send results and errors accurately; never claim an email was
    sent unless Brevo confirms success.

## 7. Extension-specific engineering rules

When working on the extension:

-   Use Chrome Extension Manifest V3.
-   Prefer TypeScript and the existing project tooling.
-   Use `@supabase/supabase-js` for the Supabase backend (the MongoDB
    backend uses plain `fetch` against the configured HTTPS API).
-   Request only necessary permissions, such as `activeTab` and
    `scripting`; the current build also uses `storage` (24h cooldown and
    recent-activity log) and `webNavigation` (SPA navigation detection).
-   Auto-scan completed navigations (including SPA route changes on Maps
    and LinkedIn) via a content script that only reads the page when the
    background worker asks; all Supabase work stays in the extension's own
    context, never in page scripts.
-   Never write without the cleaning gate: non-generic business name, at
    least one validated email or phone number, a real business website
    origin (never a platform origin), no feed/search/list/login-wall pages,
    and a 24h per-URL cooldown. Skipped pages stay silent; failures never
    claim success.
-   The extension may read the single Google Maps business detail panel
    the user has open (`/maps/place/…`), the single Google Search knowledge
    panel for one business (never result lists), the single LinkedIn
    company/school/showcase page the user has open, or the single LinkedIn
    personal profile (`/in/…`) the user has open, after an explicit Scan
    & Save click or during automatic page-load scans, using only rendered
    page content (no undocumented APIs). If a Maps panel is still rendering,
    the scan retries once after a few seconds before giving up. Personal
    profiles are captured as professional context only (name, headline,
    employer, profile URL) and attached to the employer's business lead;
    personal emails, phone numbers, and the Contact-info modal are never
    harvested or automated.
    It must not scrape search-result lists, feeds, automate browsing, run
    navigations by itself, or save search-engine-origin rows: Maps
    search/list pages, LinkedIn feeds/search/jobs pages and search-engine
    homepages are refused with guidance. If the panel markup changes and
    expected details are absent, fall back to asking the user to open the
    business's official website. Note LinkedIn company pages publish no
    emails or phone numbers, and show little to logged-out visitors.
-   Do not crawl additional pages silently or navigate on the user's behalf.
-   Keep database operations in the extension's own context, not in
    scripts executing inside the business website.
-   Handle restricted browser pages and unsupported sites gracefully.
-   Require a stored organisation ID before any save; tag every insert
    with it and never update it afterwards.
-   Keep the popup compact: branding, **Scan & Save**, loading state, a
    brief detected-data preview, and clear success/error messages.
-   Use SophNex primary brand colour `#090138`.
-   Contact enrichment via licensed third-party data providers (e.g.
    Kipplo, Hunter.io) is an approved future direction, not yet
    implemented: strictly opt-in per saved lead with human confirmation
    before any write, provider keys entered at runtime (never baked into
    the build), consent and unsubscribe state untouched, no bulk export,
    no automatic subscribing. Never clone a provider's product or scrape
    personal contact details to replicate one.
-   No dashboard, AI, Brevo, campaigns, analytics, or lead-management
    interface.

## 8. Dashboard-specific engineering rules

When working on the dashboard:

-   Inspect its existing framework, routing, styling system, auth model,
    deployment setup, and Supabase integration before changing anything.
-   Reuse existing components, conventions, and infrastructure where
    sensible.
-   Read from the same `public.marketing_list` table; do not create a
    second lead source without a clear requirement.
-   Subscribe to it live (`postgres_changes` on INSERT and UPDATE) rather
    than polling; the extension writes inserts and fill-only enrichment
    updates at any time.
-   When tracking calls, emails, meetings, or outreach status, update only
    BizOne-owned fields — never overwrite the extension's contact fields
    with empty values.
-   Filter and group leads by `created_by` (organisation); the
    `marketing_list_created_by_idx` index already exists.
-   Keep AI provider credentials and Brevo credentials server-side.
-   Use server-side endpoints/functions for website retrieval, AI
    generation, and email sending.
-   Validate inputs and treat website content as untrusted data. Do not
    execute scripts from retrieved pages.
-   Keep research, draft generation, approval, sending, and tracking as
    distinct operations.
-   Avoid duplicate sends. Use appropriate idempotency or send-state
    handling.
-   Do not mark a lead as contacted or an email as sent until the
    delivery provider confirms the operation.
-   Do not build dashboard features into the Chrome extension.

## 9. Privacy and data handling

-   Collect only publicly available business information relevant to
    business outreach.
-   Do not collect passwords, payment data, or unrelated sensitive
    personal information.
-   Treat page content, metadata, structured data, and AI-retrieved
    content as untrusted input.
-   Sanitize extracted values and validate URLs and email addresses.
-   Minimize stored data and avoid unnecessary logging.
-   Never log API keys, SMTP credentials, or other secrets.
-   Keep `.env` files out of version control and provide `.env.example`
    files containing placeholders only.

## 10. Working in either repository

Before changing code:

1.  Identify whether the current repository is the extension or
    dashboard.
2.  Inspect its files, README, package scripts, existing implementation,
    and relevant environment configuration.
3.  Read this `AGENTS.md` and any more specific project instructions.
4.  Verify the actual Supabase schema (or the MongoDB collection
    contract) and existing integrations when the task depends on them.
5.  Separate already implemented functionality from planned
    functionality. Do not claim a feature exists without inspecting it.
6.  Make only changes required by the user's current request.

After changing code:

-   Run the available type checks, lint checks, tests, and production
    build.
-   Fix errors introduced by the changes.
-   Do not claim tests passed unless they were actually run.
-   Update the relevant README with setup, environment variables, build,
    and run instructions.
-   State manual verification steps and any remaining blockers.
-   Preserve working behaviour and avoid unrelated rewrites.

## 11. Scope priority

Unless the user explicitly changes priorities, follow this delivery
order:

1.  Build and verify the Chrome extension's lead capture and database
    saving (Supabase and/or the mirrored MongoDB path).
2.  Confirm collected records appear correctly in
    `public.marketing_list`.
3.  Build the dashboard's lead viewing and management features.
4.  Add website research and AI-generated email drafts using OpenCode Go
    / DeepSeek V4.1 Flash.
5.  Add human approval and Brevo sending.
6.  Add outreach tracking and follow-up workflow.

The immediate extension task is only step 1. Do not start later phases
unless asked.

## 12. Definition of done for the extension

The extension is complete when the user can configure the backend
(`VITE_DB_TYPE` plus the Supabase URL/publishable key or the MongoDB API
values), build and load the extension in Chrome, open a business's
official website, and verify that the business appears in
`public.marketing_list` (or the mirrored MongoDB collection) —
automatically via the cleaning gate, or via the manual Scan & Save button.

The extension must also handle duplicate records and businesses without
email addresses, and must show truthful success and error states.
