# Interoperability-results — Azure Function backend

Backend for the [Interoperability Maturity Self-Assessment](https://amc-dats.github.io/semantic-interoperability/)
webapp ([amc-dats/semantic-interoperability](https://github.com/amc-dats/semantic-interoperability))
and its Ceres-internal variant ([amc-dats/semantic-interoperability-ceres](https://github.com/amc-dats/semantic-interoperability-ceres),
live at https://amc-dats.github.io/semantic-interoperability-ceres/), per
`self_assessment_app_brief.md`. Three HTTP endpoints, Node.js 22 on a
Consumption (Windows) plan, deployed to the pre-provisioned
`interoperability-results` Function App (resource group
`IndustryAzureDTAMC`, region Sweden Central) — one Function App serves both
frontends.

## Endpoints

- **`POST /api/submit-assessment`** — saves the full response row
  (business context, 36 question ratings, scores, goals, validation) to
  Azure Table Storage. Flattens the frontend's nested JSON payload into a
  flat entity (`src/lib/flatten.js`) so it exports cleanly to Excel/Power
  BI, per the brief's data model. Upserts by `responseId`, so the later
  optional validation-questionnaire submission lands on the same row.
- **`POST /api/submit-assessment-ceres`** — same shape and behaviour, for
  the Ceres frontend: no business context (every respondent is from
  Ceres), and the longer Internal Expert Validation Survey (Plain) in
  place of the external 4-question validation survey. Flattened by
  `src/lib/flattenCeres.js`, written to a separate table (see "Storage").
- **`POST /api/send-results`** — accepts `{ email, resultsHtml }`, sends an
  HTML results email via SMTP2GO, and never persists the address (see
  "SMTP2GO setup" below). `resultsHtml` (score summary + immediate actions) is rendered by
  the *frontend* (`webapp/src/lib/emailSummary.ts`) and passed straight
  through, since only the frontend has the question/roadmap data needed to
  compute it — this backend only supplies the email's outer template
  (`src/lib/emailTemplate.js`). Shared by both frontends unchanged.

## Storage

- **Tables**: `Responses` (general-audience app) and `ResponsesCeres`
  (Ceres-internal app), both in the `semanticinteroperability` storage
  account (each created automatically on first call if it doesn't exist).
  `src/lib/tableClient.js`'s `getTableClient(tableName)` is parameterised
  so both routes share the same storage connection/account but write to
  their own table. Uses the Function App's own `AzureWebJobsStorage`
  connection — already pointed at this account — rather than a second
  connection-string setting.
- **Email is never written here.** Both submit routes defensively strip an
  `email` field if one's ever present on the payload; `send-results` only
  ever receives the address as a request parameter, never writes it
  anywhere, and it falls out of scope once the handler returns.

## SMTP2GO setup

`send-results` calls SMTP2GO's HTTP API directly (`POST
https://api.smtp2go.com/v3/email/send`, no SDK dependency) and needs two
Function App **Application Settings**:

- `SMTP2GO_API_KEY` — from an SMTP2GO account (free tier: 200
  emails/day, 1,000/month, no expiry), scoped to `Emails: /email/send`
  only
- `SMTP2GO_FROM_EMAIL` — `results@mellocosta.com`; must exactly match a
  verified sender or the send fails

**Sender domain is `mellocosta.com`, not `cranfield.ac.uk`.** The
original plan was to send as a Cranfield address via SMTP2GO's Single
Sender verification, but Cranfield's DMARC policy hard-rejects mail from
domains it doesn't recognize as authorized senders (`550 5.7.515`,
`Dkim=Pass Spf=Pass Dmarc=Fail` — signing/SPF checks out for SMTP2GO's
own domain but doesn't align with the `cranfield.ac.uk` From address),
and there's no DNS access to `cranfield.ac.uk` to fix that alignment.
Switched to `mellocosta.com` (a personally-owned domain) with full
**Domain Authentication** instead of Single Sender verification — three
CNAME records added at the DNS host (Bluehost) for return-path, DKIM,
and link tracking — which fixes DMARC alignment properly and lets any
`@mellocosta.com` address send without per-address verification.

Both settings are already set as Application Settings on the deployed
Function App. Until both are set, the endpoint responds `503 { ok:
false, error: "Email delivery is not configured yet" }` rather than
crashing. To set or rotate them:

```
az functionapp config appsettings set \
  --name interoperability-results \
  --resource-group IndustryAzureDTAMC \
  --settings SMTP2GO_API_KEY="<key>" SMTP2GO_FROM_EMAIL="<verified-sender>"
```

(Switched from SendGrid, whose free tier became a time-limited trial;
SMTP2GO's free tier has no expiry. The old `SENDGRID_API_KEY` /
`SENDGRID_FROM_EMAIL` settings should be removed from the Function App
once the swap is confirmed working.)

A newly authenticated sending domain has no reputation history yet, so
early emails may land in spam rather than the inbox — expected, and
should improve as the domain sends more without being marked as spam.

## Running locally

Needs [Azure Functions Core Tools v4](https://learn.microsoft.com/azure/azure-functions/functions-run-local).

```
npm install
cp local.settings.json.example local.settings.json   # fill in AzureWebJobsStorage
npm start   # func start, http://localhost:7071
```

`local.settings.json` is git-ignored (it holds the storage connection
string) — there's no `.example` committed with a real key in it, ask for
the connection string or generate your own via `az storage account keys
list --account-name semanticinteroperability`.

## Deploying

**No CI/CD pipeline yet** — deployment is a manual `az` command. This
Function App has Basic Auth (SCM publishing credentials) disabled, so it
must be deployed via an Azure AD-authenticated method, not FTP/username-password:

```
az functionapp deploy \
  --name interoperability-results \
  --resource-group IndustryAzureDTAMC \
  --src-path <path-to-zip> \
  --type zip
```

The zip needs `node_modules` included (production deps only — this app
doesn't use Oryx remote build), so zip the whole directory minus
`local.settings.json`, `.git`, and `.gitignore`. `az functionapp deploy`
can time out client-side (HTTP 504) on a cold deploy even though the
deployment completes successfully server-side — check
`https://interoperability-results-d4cha8e5d8dufnaa.scm.swedencentral-01.azurewebsites.net/api/deployments/latest`
before assuming it failed.

Setting up a GitHub Actions workflow for this (matching the frontend's
auto-deploy-on-push pattern) would need an Azure AD app registration with
federated credentials (OIDC) or a publish profile as a GitHub secret —
not done yet, since that's a real addition to the Azure tenant's app
registrations that's worth agreeing on first rather than doing silently.

## CORS

Allowed origins currently: `https://amc-dats.github.io` (the deployed
frontend) and `http://localhost:5173` (for testing the real backend from
local dev, if `VITE_API_BASE` is pointed at it — local dev uses a mock
backend by default; see the frontend repo's README). CORS is origin-based,
not path-based, so this same `https://amc-dats.github.io` entry already
covers the Ceres frontend too (`/semantic-interoperability-ceres/` is a
path on the same origin) — no separate CORS entry was needed for it.

```
az functionapp cors add --name interoperability-results --resource-group IndustryAzureDTAMC --allowed-origins "<origin>"
```
