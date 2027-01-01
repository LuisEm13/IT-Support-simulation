# LabDesk database integration

**Itlabproject** · `txbtnravlqseugsulzdk` · [Supabase](https://supabase.com/dashboard/project/txbtnravlqseugsulzdk)

## Launch

Use Node 24 in the LabDesk project directory. Run `npm ci` for a clean application install. The MCP dependencies are separate. Install them with `npm ci --prefix .codex/labdesk-mcp --ignore-scripts` on a new checkout.

- `npm run preview:cloud` builds LabDesk and serves it at [127.0.0.1 on port 5174](http://127.0.0.1:5174/). Select **Sign in**, **Create account** or **Continue as guest**. A new account gets a learner profile, default preferences and a private queue of training tickets. The guest workspace stays separate. To return to the login page from a guest lab, select **Exit lab → Guest account → Sign in or create account**.
- `npm run dev:local` runs offline at [127.0.0.1 on port 5173](http://127.0.0.1:5173/). Guest progress stays in that browser. Switching ports changes browser storage.
- In cloud mode, wait for **Synced with Supabase** before closing the browser. Use **Profile & settings** for the display name, default mode, avatar, sync status and retry. **Help Desk → Work notes** accepts private ticket attachments.
- A stale browser cannot overwrite a newer cloud revision. Reload after a conflict. The previous local draft is retained under the per-account storage key ending in `.conflict`. There is no automatic merge between simultaneous editing sessions.

Set `VITE_SUPABASE_URL` to `https://txbtnravlqseugsulzdk.supabase.co` and use the matching public `VITE_SUPABASE_PUBLISHABLE_KEY` from the project. [Build validation](../scripts/project-config.js) pins the public key fingerprint. Re-verify the replacement key against this project before updating its fingerprint on rotation. The [client transport](../src/project.js) rejects other destinations and redirects. There is no administrative credential in the browser.

## Live migration history

The starting catalog contained no public tables, migration entries, user accounts or matching buckets. The six [SQL migrations](../supabase/migrations) were applied in order through the project-scoped `it_lab` MCP transport. The upstream service recorded the following versions. Do not replay the files. Make future schema changes in a new, consecutive migration.

| Local version | MCP history version | Purpose |
| --- | --- | --- |
| 202612290001 | 20270101150111 | Auth enrollment, profiles, results, checkpoint and certificate records |
| 202612290002 | 20270101150131 | Learning catalog, simulation entities and owner policies |
| 202612290003 | 20270101150144 | Revision checks, scoring and transactional checkpoint writes |
| 202612290004 | 20270101150158 | Two private buckets and storage policies |
| 202612290005 | 20270101150710 | Private checkpoint access, aggregate admin reporting, ticket assignments and certificate checks |
| 202612290006 | 20270101164411 | Per-user conversation quotas, private usage records and service-only reservation and completion functions |

## Verified database structure

The release catalog contained **56 public tables** with RLS enabled. The catalog reported **63 public policies**, **66 foreign keys** and **5 storage object policies**. The published training content covers 11 paths and lessons with 117 practical assessment objectives.

| Area | Tables |
| --- | --- |
| Accounts | profiles, user_roles, user_preferences |
| Learning | learning_paths, learning_modules, lessons, learning_progress, lesson_completions |
| Labs | laboratories, laboratory_sessions, laboratory_progress, laboratory_configurations, simulation_events |
| Hardware | hardware_categories, hardware_components, virtual_computers, computer_components, assembly_sessions, assembly_actions |
| Network | network_devices, network_interfaces, network_topologies, network_connections, ip_configurations, vlans, network_simulation_sessions |
| Server and directory | virtual_servers, domains, active_directory_users, active_directory_groups, organizational_units, group_policies, domain_join_records, server_services |
| Help Desk | tickets, ticket_comments, ticket_assignments, ticket_work_logs, ticket_attachments, ticket_categories, lab_ai_usage |
| Assessments | assessments, assessment_questions, assessment_attempts, assessment_answers, assessment_results |
| Recognition | achievements, user_achievements, certificates |
| Activity | activity_logs, user_sessions, laboratory_events |
| Shared persistence | lab_progress, lab_settings, lab_results, lab_completions |

## How saving works

The React simulation engine handles the current interaction. [Checkpoint serialization](../src/checkpoint.js) omits temporary passwords, authentication fields, terminal history and raw pointer movements. Meaningful actions are recorded with an identifier, time, action, device and outcome. Use fictional data in free-text notes, simulated files and uploads.

[Cloud sync](../src/cloud.js) coalesces changes for 750 ms, writes an account-specific browser draft and queues calls to `lab_save`. That function obtains ownership from Supabase Auth, checks the previous revision, stores the full resume snapshot and updates relational records in the same transaction. Guided and Practice keep separate shared offices. A submitted session stays locked. Practice and assessment results are preserved across restarts. A server-side trigger compares practical objectives, errors, passing score, time and simulated evidence. Only eligible assessment results can generate a server-issued certificate. The browser still runs the simulation, so this is a training assessment with client-supplied evidence.

Public learning content follows publication policies. Learners cannot promote themselves, issue certificates or access other accounts' private records. Administrators can manage other profiles, settings and revocations and read aggregate passing counts. The app does not grant the first account administrator access. A trusted project owner must designate any administrator separately.

The private `profile-avatars` bucket limits images to 2 MB. The private `lab-attachments` bucket limits supported images, text and PDFs to 5 MB and checks ticket ownership. PDFs for certificates are generated on demand from issued records. The GLB files remain under [public/models](../public/models). No certificate or simulation asset bucket is needed.

## Operations and verification

The normal [it_lab configuration](../.codex/config.toml) permits only get_project_url, list_tables, list_migrations and list_extensions. Run `npm run mcp:check` to verify the reference and read the public catalog. Use `npm run mcp:login` if OAuth expires and `npm run mcp:open` for an isolated Codex CLI session.

The maintenance entry point uses the same pinned MCP transport with a separate OAuth grant for the authorized migrations. It checks the live URL before database calls and verifies the reviewed SQL fingerprint and history before each application. The regular launcher has no write tool. The Windows login is encrypted using DPAPI outside the repository. The deployment OAuth grant is separate from a learner login.

Run `npm test` against disposable PostgreSQL and the simulation engine. After `npm run build`, use `npm run test:office`, `npm run test:ui` and `npm run test:3d` for browser coverage. The [live integration test](../test/it-lab-live.js) is excluded from the ordinary test suite. It provisions two temporary Auth fixtures through it_lab, exercises the actual app APIs using learner credentials, and removes only the tagged fixtures and their uploaded objects. It requires explicit authorization for the test writes.

## Verification results

The build, all 56 automated tests and the UI, shared office and 3D browser suites passed. The final read-only MCP check returned the expected project reference and 55 public tables.

The live test signed in two temporary users, checked profile creation and read access to all 55 tables, and saved and restored sessions for all 11 labs. Restored state included a physical assembly action and a Help Desk conversation. In Edge, a saved profile change survived clearing the LabDesk cache and reloading with no console errors.

The timed networking assessment produced a certificate. Public verification reflected its later revocation. A learner could neither grant themselves administrator access nor read another user's private data. An administrator could view aggregate results while private checkpoints remained inaccessible. Uploads and downloads worked in both private buckets, and the second account could not download the first account's files.

Cleanup left zero test accounts, test profiles or uploaded test files. The temporary maintenance credential was removed from this computer. The normal read-only login remains available.

Live tests used confirmed temporary accounts. Email delivery, signup confirmation redirects, completing every assessment in the cloud and a hosted Vercel deployment were outside the verification. Check the [Auth redirect allowlist](https://supabase.com/docs/guides/auth/redirect-urls) for the actual site origin before a public deployment.
