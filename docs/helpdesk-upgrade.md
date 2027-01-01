# LabDesk Help Desk upgrade

## Release status

[LabDesk is live on GitHub Pages](https://luisem13.github.io/IT-Support-simulation/) at release `6d67b14`. The project-scoped `it_lab` MCP verified `https://txbtnravlqseugsulzdk.supabase.co` and 55 public tables before the upgrade. Migration 006 was applied as `20270101164411`. The live database now has 56 RLS-enabled tables. The `lab-customer` Edge Function is active at version 1 with JWT verification enabled. No learner records were used for the guest release check. No billable OpenAI requests were made. The presence of the hosted OpenAI key and a signed-in AI response remain unverified.

The public login, dashboard and 3D smoke test loaded 23 models. A fresh guest session on HD-1042 accepted the reported priority, answered the original error and internet questions, and showed 2 of 7 objectives and both messages after refresh. The function returned HTTP 204 for the GitHub Pages preflight and HTTP 401 for an unsigned request.

## Findings and fixes

| Reproduced or identified issue | Change |
| --- | --- |
| The Windows Update customer answered the initial error question, then asked the trainee to ask about the error again when asked about internet connectivity. A small set of English patterns selected canned replies. | Normalization, common misspellings and transpositions, multilingual topics and prior-turn context now select observations about the current PC. HD-1042 can report working internet and a failed update at the same time. Turning off the adapter changes the answer. |
| The form and SQL used the reported priority when the stored selection was empty. The guide compared the empty value directly. | Claim accepts the displayed priority, including legacy claimed attempts. Category, impact, urgency and calculated priority share one validator. The guide explains mismatches. Escalation requires documentation and changes assignment until reclaimed. |
| A stale confirmation, evidence from another workstation, or a diagnostic action performed in a different order could give an incorrect result. | Validation checks the affected device and live service. A subsequent outage invalidates confirmation. Supported alternatives include PowerShell, adapter inspection, a browser test and a successful resolver lookup after an early DNS repair. |
| Repeated UI implementations could disagree about status, notes and eligibility to close. | The panel and incident page share conversation, triage and closure controls. Work notes remain internal. Reopening before submission archives the resolution and requires a fresh customer check. Successful closure unlocks Finish lab when all objectives are satisfied. |
| The original serializer stripped any field named history, including conversation context. | Terminal transcripts stay ephemeral. The pending AI turn uses a separate bounded recent-turn list, plus a summary of earlier topics. A reload can display the saved rule-based response even if generation was interrupted. |
| The original percentage provided limited coaching. | The result and saved report include technical, communication, troubleshooting and documentation scores, estimated satisfaction, SLA, actions, missed steps and learning recommendations. |

The audit covered the Vite and React entry points, Supabase client and session cache, shared office, simulation actions, catalog, objective and assessment code, tickets, local migrations, test harness and build paths. Existing 3D controls, desktop applications, authentication and storage workflow remain in place. The ten existing ticket scenarios cover DNS, domain login, printing, DHCP, Ethernet, PDF software, Windows Update, routing, file permissions and a suspicious attachment. Each has its own fictional employee, role, personality, knowledge level, initial mood, timeline and impact.

## How it works

1. React dispatches a turn to the active simulation. The engine derives observable facts from the affected PC, network and account state. It records the trainee message, a complete local reply, topic and evidence metadata, and, when applicable, an AI request in the same checkpoint. Chat can request verification. It cannot perform a repair.
2. Rule-based mode and guests use the local reply. Automatic hybrid generally skips simple greetings, acknowledgments and confirmations. AI mode requests generation for eligible signed-in turns. Offline, unsafe, invalid or unsuccessful requests retain the local reply. The customer status, typing delay, delivery label and answer source appear in the thread. One pending request is allowed per attempt.
3. For an eligible turn the browser flushes the revision-checked checkpoint, then sends only the session ID and turn UUID to `lab-customer`. The function checks the project, request shape, origin and [Supabase user authentication](https://supabase.com/docs/guides/functions/auth). `lab_ai_reserve` checks account status, ownership, the current unsent turn in the saved active ticket and matching configuration. It serializes reservations per user and enforces rolling quotas and uniqueness.
4. The provider receives the fictional profile, current mood, reported incident, device, visible symptoms, availability, restart status, recent attempts, relevant observations, up to four prior exchanges and up to 15 earlier topic names. The function filters inputs and redacts common credentials, email addresses and phone patterns. Internal work notes, grading rules, root-cause selection, hidden guides, raw terminal history and full device state are excluded. Only use fictional data. Pattern-based redaction cannot detect every private detail.
5. The OpenAI adapter requests a [structured response](https://developers.openai.com/api/docs/guides/structured-outputs) with storage disabled and a 170-token output limit. It can arrange observed facts and add approved conversational phrases in the trainee’s language. For unclear questions it can choose among the available observations. Invalid or unsupported claims fall back to rules. The model has no tools and cannot set evidence, priority, status, grades or certificates. The generation interface also accepts a different server-side provider factory.
6. Each provider attempt has a 3.5-second timeout. Transient network and selected server errors allow one retry with backoff and jitter. The browser waits at most 12 seconds including the initial save. Failed, duplicated, stale and mismatched responses cannot replace a newer answer. `lab_ai_finish` records a terminal outcome and provider-reported counts. A lost final write can leave a pending reservation. A timeout may have consumed provider tokens that were never reported.

### Data and scoring

Existing `lab_progress`, `laboratory_sessions`, `laboratory_configurations`, `laboratory_progress`, `tickets`, `ticket_comments`, `ticket_work_logs`, `ticket_assignments`, `simulation_events`, `activity_logs` and `lab_results.feedback` carry the conversation, profile, evidence, activity, resolution and report. A stale revision triggers the existing sync warning. Reload to reconcile a newer cloud checkpoint. Simultaneous tabs do not merge conflicting edits.

The single new table, `lab_ai_usage`, stores owner, session, turn, time, model, outcome, attempt and token counts. It has a composite session foreign key, per-user uniqueness, indexes and RLS. Active authenticated learners can read their own rows. Both RPCs require the service role. Usage rows contain no prompt text or API keys. Count reservations by outcome and sum input and output tokens to monitor use. Rejected requests before reservation, including missing credentials and rate limits, have no usage row.

The existing seven SQL assessment labels are preserved. The first five check triage, symptoms, investigation, root cause and repair with testing. Step six requires customer confirmation. The guide and Resolution tab show documentation and closure separately under the final requirement. A resolution summary or work note needs at least 25 characters and four distinct words. If the summary is the only complete documentation, closure also records it in the internal work log for assessment compatibility.

Overall score is rounded objective completion minus four points per recorded error, with a maximum 40-point deduction and a minimum score of zero. Timed assessments can be submitted incomplete for review. Passing requires all objectives, the pass mark and time compliance. Guided and Practice require all objectives before finishing. The guide can show seven of seven before submission. The existing cloud progress projection reserves 100% for a submitted pass.

Technical coaching checks investigation, diagnosis, service verification and error avoidance. Communication checks symptom questions, courtesy, empathy, scope and confirmation, with penalties for repetition and inappropriate requests. Troubleshooting includes triage, diagnostic and repair checks, SLA, mistakes and repeated questions. Documentation checks length and variety, diagnosis and repair/test wording. Estimated satisfaction weights communication at 35%, verified restoration at 45% and SLA at 20%, with a penalty for inappropriate requests. These are deterministic coaching estimates. Only the original overall score is used for the pass mark.

## Deployment record and repeatable checks

The migration and function below are already deployed to Itlabproject. Skip creation steps for this release. The release helper uses a separate OAuth grant scoped to database and Edge operations through the project-pinned transport. The editor remains read-only. On a new workstation, the release operator can run the following from the repository to request authorization and inspect the live deployment.

```powershell
node --use-system-ca .codex/labdesk-mcp/setup.js login --edge
node --use-system-ca .codex/labdesk-mcp/setup.js inspect --edge
node --use-system-ca .codex/labdesk-mcp/setup.js check-schema --edge
```

### 1. Verify and review the migration

Use PowerShell from the LabDesk repository on the Windows workstation with the existing MCP launcher. Keep the dedicated `it_lab` connection. Check the exact project URL and migration history before applying anything.

```powershell
npm.cmd run mcp:check
Get-Content -Encoding UTF8 supabase/migrations/202612290006_labdesk_conversations.sql
node --input-type=module -e "import {review} from './scripts/it-lab-migrations.js'; const {name,digest}=review().at(-1); console.log(name,digest)"
```

The reviewed migration is [202612290006_labdesk_conversations.sql](../supabase/migrations/202612290006_labdesk_conversations.sql). Its normalized SHA-256 digest is `e06a8e3dac7306b1d6de624622e513c7de8603841a0d49a9d5faca9b581c3b13`. Stop if the URL, name, digest or expected history differs. Review any change before authorizing it.

The regular MCP login is read-only. For the release, use the repository's separate, project-pinned maintenance login. Complete the Supabase OAuth prompt for Itlabproject and confirm the five existing migrations through `202612290005_labdesk_privacy` in the inspection output. If migration six already exists, skip the apply command and verify its objects.

```powershell
node --use-system-ca .codex/labdesk-mcp/setup.js login
node --use-system-ca .codex/labdesk-mcp/setup.js inspect
```

Run the next block only after those checks. The helper rechecks the target and history and applies one reviewed migration over MCP.

```powershell
node --use-system-ca .codex/labdesk-mcp/setup.js apply v202612290006_labdesk_conversations e06a8e3dac7306b1d6de624622e513c7de8603841a0d49a9d5faca9b581c3b13
node --use-system-ca .codex/labdesk-mcp/setup.js inspect
npm.cmd run mcp:check
```

Expect the migration in history, one additional RLS table (56 public tables on the audited baseline), the owner policy and two service-only functions. Verify the grants and indexes. Keep normal MCP access read-only after release. Do not reset the project or replay the baseline migrations.

### 2. Configure OpenAI and Supabase

Create a dedicated OpenAI API project key using the [OpenAI setup guide](https://developers.openai.com/api/docs/quickstart). Check API billing and model access. In the Supabase dashboard for `txbtnravlqseugsulzdk`, open [Edge Function Secrets](https://supabase.com/docs/guides/functions/secrets) and enter these values there. Keep private values out of command history, screenshots, repository files, browser storage and Vite variables.

| Name | Where and how to set it |
| --- | --- |
| `OPENAI_API_KEY` | Server secret for the dedicated OpenAI project. Omitting it leaves local replies available. |
| `OPENAI_MODEL` | Set to `gpt-4.1-mini` or use the same default. Confirm [model capabilities](https://developers.openai.com/api/docs/models/gpt-4.1-mini) before changing it. The adapter expects a compatible GPT model with structured responses. |
| `AI_PER_MINUTE` | Optional. Defaults to 6 reserved turns per user per rolling minute. Hard cap 30. |
| `AI_PER_DAY` | Optional. Defaults to 60 per rolling 24 hours. Hard cap 500. A zero quota prevents new provider reservations. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Verify these project-provided Edge runtime values are available. Keep the service role inside the function. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Retain the existing verified Itlabproject URL and public browser key for cloud builds. No OpenAI frontend configuration is needed. |

### 3. Deploy the function and test before publishing

The first release used the `it_lab` deployment helper. It checks project identity, the three source files, RLS, indexes, private RPC grants and the absence of an existing function before publishing. The bundle hash for version 1 was `e4f6730d789738d5e90a76b4ecd4e134eb79ec41682d9c21777c3bc9255abdc0`. The following creation command is for that reviewed version only. It refuses to overwrite an existing function. Keep JWT verification enabled. The function independently checks the bearer token with the target Auth service.

```powershell
node --use-system-ca .codex/labdesk-mcp/setup.js publish-customer e4f6730d789738d5e90a76b4ecd4e134eb79ec41682d9c21777c3bc9255abdc0 --edge
```

Open [the cloud preview](http://127.0.0.1:5174/) or run `npm.cmd run preview:cloud` if it is stopped. The allowed browser origins are the GitHub Pages origin and local 127.0.0.1 ports 5173 and 5174. The offline dev command intentionally disables cloud access. An AI badge plus a completed usage record on the correct project is the live success criterion. A working rule-based reply alone does not establish provider connectivity.

After verifying the hosted function, use the existing release workflow to publish when authorized.

```powershell
npm.cmd run build:pages
npm.cmd run test:pages
npm.cmd run test:login
npm.cmd run deploy
npm.cmd run test:pages -- --live
```

If a release has problems, select Rule-based mode or set a server quota to zero. Restore the prior frontend or function release if necessary. Existing checkpoints remain usable without dropping the usage table.

## Verification record

| Check | Result and boundary |
| --- | --- |
| `npm.cmd run mcp:check` | Live read-only check passed against Itlabproject. Release operations used the separate maintenance grant. |
| `npm.cmd test` | 66 passed, zero skipped or failed. Includes the ten incident resolutions, typo and language handling, follow-ups, mood, verification, early repair, concurrent tickets, stale delivery, privacy, recovery, office and physical simulation. |
| Database tests inside `npm.cmd test` | All six migrations ran in disposable PGlite with emulated Auth and Storage schemas. Verified enrollment, revision conflicts, owner isolation, RLS, attachment boundaries, grants, quota reservation, duplicate rejection, token accounting, restored chat context, closed status, 100% submitted progress and saved coaching. |
| Function tests inside `npm.cmd test` | Used simulated Auth, database and OpenAI responses. Checked target, CORS, invalid identity, missing key, invalid input and output, injection handling, retry, timeout, rate limit, quota and token counts. The JS handler and provider were exercised in Node. |
| `npm.cmd run build` and `npm.cmd run build:pages` | Both production builds passed. The compiled browser code targets only Itlabproject. |
| `npm.cmd run test:ui` | Local Playwright passed. HD-1048 advanced from claim to seven verified steps, closure, successful Finish and the performance report. Also exercised desktop tools, server and networking labs. |
| `npm.cmd run test:login` | Local Playwright with mocked Supabase passed. HD-1042 showed one step on claim, zero on a conflicting priority, and two after correcting it and discussing symptoms. Verified fallback, simulated AI delivery, typing, 390 px width, refresh, sign-out and sign-in. |
| `npm.cmd run test:office` | Local browser passed guidance, rack, UPS, shared connectivity, DHCP resume, portal access and security containment. |
| `npm.cmd run test:3d` | Local browser passed assembly and POST, disassembly, all 16 wire placements and testing, and network mounting, connection, removal and retest. |
| `npm.cmd run test:pages` | Local browser passed the repository subpath, workstation, dashboard and 3D smoke test with 23 models. |

### Release checklist

- [x] Reproduce and test the original internet question and claimed-priority mismatch.
- [x] Verify submission gating, reopening, retesting, session restore and owner isolation locally.
- [x] Confirm that automated runs use fake AI responses and that server credentials are absent from browser builds.
- [x] Verify the live migration history, RPC grants, indexes, usage policy and Edge function status in Itlabproject.
- [x] Verify the public Pages build, guest ticket flow, Auth issuer, preflight and rejection of unsigned requests.
- [ ] Sign in with a designated test account, open HD-1042 and select AI mode. Ask the two original questions, then ask a Taglish follow-up. Verify an AI-labelled grounded answer, one matching successful usage row per generated turn and no duplicate charges for a repeated request ID.
- [ ] Select Rule-based and verify there is no generation request. Disconnect after loading and confirm local answers still work. Reconnect, check sync and inspect the browser console for Auth, CORS, quota or save errors.
- [ ] In the remote workspace inspect Services, enable Windows Update and install the update. Ask the customer to retry, document the fix and test, select the cause, close and finish. Verify the cloud report and conversation after a fresh sign-in. Check a second test account cannot see these records. Remove only test fixtures created for that check.
- [ ] Verify real email Auth callbacks, signed-in conversation, private record access and model usage on the hosted release.

### Limits and extension points

The rule engine recognizes common patterns and uses bounded context. Unusual phrasing can still need clarification. AI wording is deliberately constrained to customer-visible observations and conversational phrases. Model availability, language quality, actual cost, hosted signed-in generation and delivery of real confirmation emails remain unverified in this release. The simulator uses client-produced checkpoints. Revision checks protect against stale writes. A student with control over the client may still manipulate their own simulated evidence.

The shared engine supports customer conversations in the ten existing Help Desk scenarios. The other labs retain their existing office, 3D and assessment workflows. There are no new dedicated VPN, Office or email outage labs. Questions about untested services get an explicit uncertainty response. To add a ticket, register its public catalog entry, employee profile and facts, map its observations, define diagnostic and repair predicates, then add closure and persistence tests. Update the SQL catalog through a separate reviewed migration when adding a new scenario.

## File inventory

| Area | Created | Modified |
| --- | --- | --- |
| Simulation | `src/engine/intent.js`, `src/engine/scenarios.js`, `src/engine/delivery.js`, `src/engine/performance.js` | `src/engine/customer.js`, `src/engine/desk.js`, `src/engine/world.js`, `src/engine/network.js`, `src/engine/browser.js`, `src/engine/office.js`, `src/engine/system.js`, `src/engine/grading.js` |
| React and persistence | `src/useConversation.js`, `src/TicketControls.jsx`, `src/Performance.jsx`, `src/incident.css` | `src/main.jsx`, `src/checkpoint.js`, `src/ui.jsx`, `src/Home.jsx`, `src/Incident.jsx`, `src/Lab.jsx`, `src/Workspace.jsx`, `src/Walkthrough.jsx`, `src/Records.jsx` |
| Supabase | `supabase/functions/lab-customer/index.ts`, `supabase/functions/lab-customer/handler.js`, `supabase/functions/lab-customer/provider.js`, `supabase/migrations/202612290006_labdesk_conversations.sql` | None of the earlier migrations changed |
| Tests | `test/conversation.test.js` | `test/browser.js`, `test/login-browser.js`, `test/persistence.test.js` |
| Documentation | `docs/helpdesk-upgrade.md` | `README.md` |
| Release and hosted checks | `scripts/it-lab-release.js` | `.codex/labdesk-mcp/oauth.js`, `.codex/labdesk-mcp/setup.js`, `test/it-lab-live.js`, `docs/supabase-audit.md` |
