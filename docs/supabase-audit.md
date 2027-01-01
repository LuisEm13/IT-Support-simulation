# LabDesk database setup and verification

**Itlabproject** · `txbtnravlqseugsulzdk` · [Project dashboard](https://supabase.com/dashboard/project/txbtnravlqseugsulzdk)

## Step-by-step na pag-check

### 1. Kumpirmahin ang project

Buksan ang project dashboard sa itaas. Dapat kasama sa address bar ang `/project/txbtnravlqseugsulzdk/` at ang pangalan ay Itlabproject. Kapag iba ang ID, huminto. Huwag mag-paste ng credentials sa chat o maglagay ng secret key, database password o access token sa frontend.

### 2. Alamin kung may existing tables

Sa [Table Editor](https://supabase.com/dashboard/project/txbtnravlqseugsulzdk/editor), piliin ang **public** schema. Hanapin ang walong table sa listahan sa ibaba. Para makita sa isang result ang status, puwede ring buksan ang [SQL Editor](https://supabase.com/dashboard/project/txbtnravlqseugsulzdk/sql/new) ng Itlabproject at gamitin lang itong read-only SELECT. Walang rows ng estudyante na babasahin.

```sql
select expected.name,
       c.oid is not null as table_exists,
       c.relrowsecurity as rls_enabled
from (values
  ('lab_profiles'), ('lab_settings'), ('lab_progress'), ('lab_results'),
  ('lab_completions'), ('lab_tickets'), ('lab_achievements'), ('lab_certificates')
) as expected(name)
left join pg_catalog.pg_class c
  on c.relnamespace = 'public'::regnamespace
 and c.relname = expected.name
 and c.relkind in ('r', 'p')
order by expected.name;
```

- **Lahat false** — tingnan muna ang migration history para sa version `202612290001`. Kung wala rin iyon, malamang kailangan pa ang initial setup. Huwag muna patakbuhin ang migration.
- **May true at may false**, o naitala na ang migration — huwag ulitin ang buong script. Kailangan munang ikumpara ang kasalukuyang schema, functions, policies at triggers sa draft.
- **Lahat true** — kung may false sa RLS, suriin muna ang policies at grants bago gumamit ng accounts. Kung 404 pa rin ang API, suriin ang Data API, exposed schemas at schema cache. Panatilihing protektado ang tables. Huwag i-disable ang RLS para lang mawala ang error.

### 3. I-check ang connection ng application

Sa VS Code, buksan ang **Terminal → New Terminal** sa folder ng LabDesk.

```powershell
npm.cmd run audit:supabase
```

Dapat parehong match ang development at production settings. Ang tamang Auth issuer ay `https://txbtnravlqseugsulzdk.supabase.co/auth/v1`. Ang script ay GET-only at walang kinukuhang user records. Hihinto ito kung may maling URL, key o existing CLI link. Magbabalik ito ng nonzero status kung may table na hindi makita o hindi matukoy. Normal ang anonymous permission denial sa private tables kapag maayos ang grants. Hindi nito napapatunayan ang signed-in access.

### 4. Ikonekta ang Codex nang hiwalay

Ang `it_lab` ay nakatali sa Itlabproject. Hiwalay ang OAuth ng MCP sa sign-in ng estudyante. Sa Windows, gamitin ang project folder at Node 24. Sa bagong checkout lang, i-install ang hiwalay na MCP dependencies gamit ang `npm.cmd ci --prefix .codex/labdesk-mcp --ignore-scripts`.

Para sa karaniwang connection check, gamitin ang command na ito.

```powershell
npm.cmd run mcp:check
```

1. Hanapin ang `MCP verified project txbtnravlqseugsulzdk` at `MCP public schema read passed`. Ang zero tables ay valid na resulta sa isang bakanteng public schema.
2. Kung kailangan ng bagong login, gamitin ang `npm.cmd run mcp:login`. Sa browser, piliin ang Supabase account at organization ng Itlabproject. I-review ang read permissions ng **LabDesk read-only MCP** at aprubahan. Hintayin ang callback at resulta ng database check sa terminal. Huwag i-share ang browser URL o authorization code.
3. Gamitin ang `npm.cmd run mcp:open` para sa isang bagong isolated Codex session. Inuulit muna nito ang read-only check. Kapag kailangan ng manual verification, gamitin ang prompt sa ibaba.

> Use only it_lab. Call get_project_url first. Stop unless the URL is exactly https://txbtnravlqseugsulzdk.supabase.co. Then read the public table catalog with list_tables. Do not run SQL or make changes.

Huwag gamitin ang default na global `supabase` server para sa LabDesk. Hindi awtomatikong nagpapalit ng server ang dati nang bukas na Codex session. Ang [VS Code](../.vscode/mcp.json) at [Codex](../.codex/config.toml) ay gumagamit ng parehong lokal na stdio adapter. Ang adapter ang nag-aasikaso ng upstream OAuth, kaya puwedeng lumabas na `unsupported` ang native OAuth ng local stdio server. Ang actual database check ang batayan ng connection.

Na-reproduce ang malformed HTTP chunking sa uncompressed discovery response. Gumagamit ang adapter ng opisyal na MCP SDK, gzip at normal na TLS validation. Naka-encrypt sa Windows user account gamit ang DPAPI ang login sa `%LOCALAPPDATA%\LabDesk`. Walang token sa workspace o frontend. Hindi kailangan ng personal access token.

### 5. Huminto bago ang migration

Ang [SQL draft](../supabase/migrations/202612290001_labdesk.sql) ay para sa Itlabproject. Walang awtomatikong migration sa startup, build o deployment. Walang naka-link na Supabase CLI project noong audit. Ang SQL file mismo ay gagamit ng database na kasalukuyang napili ng operator. Hindi security control ang comment sa itaas ng file.

Kapag may hiwalay nang pahintulot para sa migration, i-review ang current schema at migration history at maghanda ng backup kung may data. Para sa Supabase CLI, ang target na kailangang i-link ay `txbtnravlqseugsulzdk`. I-verify ulit ang link at pending migration list bago mag-apply. Kung na-apply na ang bersiyong ito, gumawa ng hiwalay na incremental migration para sa mga pagbabago. Huwag mag-replay ng initial schema. Huwag magpatakbo ng `npm test` habang bawal ang migration dahil kasama roon ang PGlite migration test.

### 6. Pagkatapos lang ng approved database setup

- Sa **Authentication → URL Configuration** ng Itlabproject, i-check ang allowed redirect URL para sa local preview na `http://127.0.0.1:5174`. Sa hosted deployment gamitin ang aktuwal na production origin para sa Site URL.
- `npm.cmd run dev:local` sa port 5173 ay offline. Walang sign-in o cloud sync dito.
- Para sa cloud-enabled build na lokal ang web server, gamitin ang `npm.cmd run preview:cloud` at buksan ang [local preview](http://127.0.0.1:5174/). Ibang browser storage ang port 5174. Hindi nito awtomatikong inililipat ang guest progress.
- Sa **Exit lab → Guest account → Sign in or create account**, gumamit ng test account sa Itlabproject. Kumpirmahin ang email kung kailangan. Mag-save ng isang lab at tingnan kung lumabas ang **Synced with Supabase**. Mag-sign in sa ibang browser gamit ang parehong test account para ma-verify ang remote restore. Gumamit ng ikalawang test account para matiyak na hiwalay ang progress. I-verify rin ang RLS gamit ang database tests sa hiwalay na approved test environment.

## Audit results

| Area | Evidence and limitations |
| --- | --- |
| Frontend and Auth | One Supabase client in [cloud.js](../src/cloud.js). [project.js](../src/project.js) fixes the HTTPS origin and rejects other destinations and redirects. GET Auth settings returned 200 with email enabled. The OpenID issuer matched the intended project. No live user sign-in, signup, or write was attempted. |
| Database routing | Profile, settings, progress, administration, certificates and the lab_verify RPC all use the same client. A local browser intercepted sign-in and RPC requests and verified the target and key without transmitting either request. All eight zero-row REST checks returned 404 PGRST205. The API could not find these relations. An authorized catalog check is still needed. |
| Project separation | The workspace scan included application source, scripts, hidden configuration, static assets, SQL and built files. No other Supabase project URL, known previous reference, foreign publishable key, embedded access token or secret key was found. Dependencies were excluded. The global Codex configuration remains outside the workspace. |
| MCP | Authenticated and verified through the isolated it_lab server. get_project_url returned https://txbtnravlqseugsulzdk.supabase.co and list_tables returned zero public tables at verification time. The only permitted tools are get_project_url, list_tables, list_migrations and list_extensions. No SQL or migrations were run. |
| Migration | One local SQL draft defines eight tables, RLS, enrollment, reporting and verification. The draft now covers all 11 labs, including disassembly and network installation, current exam times and NVMe assembly. Metadata was checked without executing SQL. Neither the schema nor the policies were tested against a database. |
| Environments | Local development and the locally built production bundle used the same public key and URL. The build rejects a changed URL or key. Only the approved publishable key is injected. Offline mode receives no key. A future key rotation requires re-verifying that key against Itlabproject and updating the public key fingerprint in [project-config.js](../scripts/project-config.js). |
| Hosting | No linked Vercel project or hosted environment was available for inspection. In Vercel set VITE_SUPABASE_URL to https://txbtnravlqseugsulzdk.supabase.co and VITE_SUPABASE_PUBLISHABLE_KEY to the verified public key for the deployment environments you use. No deployment was made. |

[Supabase MCP scoping](https://supabase.com/docs/guides/ai-tools/mcp) · [Codex project trust](https://developers.openai.com/codex/config-basic/) · [REST error codes](https://docs.postgrest.org/en/stable/references/errors.html) · [Supabase migrations](https://supabase.com/docs/guides/deployment/database-migrations) · [Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Vite environments](https://vite.dev/guide/env-and-mode)
