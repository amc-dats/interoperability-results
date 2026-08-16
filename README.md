# Interoperability-results — Azure Function backend

Backend for the [Interoperability Maturity Self-Assessment](https://amc-dats.github.io/semantic-interoperability/)
webapp ([amc-dats/semantic-interoperability](https://github.com/amc-dats/semantic-interoperability)),
per `self_assessment_app_brief.md`. Two HTTP endpoints, Node.js 22 on a
Consumption (Windows) plan, deployed to the pre-provisioned
`interoperability-results` Function App (resource group
`IndustryAzureDTAMC`, region Sweden Central).

## Endpoints

- **`POST /api/submit-assessment`** — saves the full response row
  (business context, 36 question ratings, scores, goals, validation) to
  Azure Table Storage. Flattens the frontend's nested JSON payload into a
  flat entity (`src/lib/flatten.js`) so it exports cleanly to Excel/Power
  BI, per the brief's data model. Upserts by `responseId`, so the later
  optional validation-questionnaire submission lands on the same row.
- **`POST /api/send-results`** — accepts `{ email, resultsHtml }`, sends an
  HTML results email via SendGrid, and never persists the address (see
  "SendGrid setup" below — **not configured yet**, returns `503` until it
  is). `resultsHtml` (score summary + immediate actions) is rendered by
  the *frontend* (`webapp/src/lib/emailSummary.ts`) and passed straight
  through, since only the frontend has the question/roadmap data needed to
  compute it — this backend only supplies the email's outer template
  (`src/lib/emailTemplate.js`).

## Storage

- **Table**: `Responses` in the `semanticinteroperability` storage account
  (created automatically on first call if it doesn't exist). Uses the
  Function App's own `AzureWebJobsStorage` connection — already pointed at
  this account — rather than a second connection-string setting.
- **Email is never written here.** `submit-assessment` defensively strips
  an `email` field if one's ever present on the payload; `send-results`
  only ever receives the address as a request parameter, never writes it
  anywhere, and it falls out of scope once the handler returns.

## SendGrid setup — the one thing still missing

`send-results` needs two Function App **Application Settings** that
aren't set yet:

- `SENDGRID_API_KEY` — from a SendGrid account (free tier is fine)
- `SENDGRID_FROM_EMAIL` — a sender address verified in that SendGrid
  account (single sender verification, or a verified domain)

Until both are set, the endpoint responds `503 { ok: false, error:
"Email delivery is not configured yet" }` rather than crashing. Once you
have them:

```
az functionapp config appsettings set \
  --name interoperability-results \
  --resource-group IndustryAzureDTAMC \
  --settings SENDGRID_API_KEY="<key>" SENDGRID_FROM_EMAIL="<verified-sender>"
```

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
backend by default; see the frontend repo's README).

```
az functionapp cors add --name interoperability-results --resource-group IndustryAzureDTAMC --allowed-origins "<origin>"
```
