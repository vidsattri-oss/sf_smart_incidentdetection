# VidSatAI Incident Control Room — Smart Salesforce Incident Detection

Real-time **Salesforce Case** streaming, AI triage with **Microsoft Foundry (`gpt-6-luna`)**, live **Control Room & System Impact Graph**, and severity-based **Slack** cluster notifications — built on **Microsoft Fabric** using **Rayfin**.

## Live Demo

![VidSatAI Incident Control Room Demo](./assets/demo.gif)

---

## Architecture & Workflow

1. **Salesforce Case Streaming (`fetchSalesforceCases`)**
   - Polls open Salesforce Cases (`IsClosed = false`) incrementally using a `sinceIso` watermark and `caseNumber` deduplication.
   - Prevents overlapping stream polls and automatically prunes closed/duplicate records on load.
2. **Pre-Plot AI Enrichment (`analyzeSalesforceCase`)**
   - Calls **Microsoft Foundry `gpt-6-luna`** (`/openai/v1/responses`) with automatic `Retry-After` / exponential backoff on `429` / `503` / `504`.
   - Extracts **sentiment**, **sentiment score** (`-1.0` to `+1.0`), **severity** (`Critical`, `High`, `Medium`, `Low`), **impacted systems**, **cluster key**, and an **executive AI summary** before plotting.
3. **Control Room Dashboard (`ControlRoomTab` + `SystemImpactGraph`)**
   - **KPIs:** Active Cases, Critical/High Alerts, Average Sentiment, and Impacted Systems.
   - **Organization & System Impact Graph:** Interactive SVG topology mapping Salesforce Accounts → Impacted Systems → Incident Clusters.
   - **Severity Across Plan:** Vega-Lite stacked bar chart (`@microsoft/fabric-visuals`) and severity filter pills.
4. **Action & Slack Dispatch (`ActionDispatchTab`)**
   - Groups incidents by `clusterKey` with severity-routed default Slack channels (`#inc-critical-ops`, `#inc-high-priority`, `#inc-triage-feed`).
   - Dispatches formatted Slack Block Kit alerts via `sendSlackClusterAlert` and logs every dispatch in `SlackNotification` (`@microsoft/fabric-datagrid`).

---

## Project Structure

```text
packages/
  data/         # Rayfin @entity models (CaseIncident, SlackNotification)
  shared/       # Shared TypeScript contracts
  functions/    # Fabric User Data Functions (Salesforce, Foundry gpt-6-luna, Slack)
  frontend/     # React + Vite + Tailwind v4 UI (VidSatAI theme)
rayfin/
  rayfin.yml    # Fabric services & declared secret names
assets/
  demo.gif      # Trimmed walkthrough recording
```

---

## Setup & Deployment

### Prerequisites
- **Node.js 24 LTS** (or 20/22 LTS)
- **Microsoft Fabric** workspace backed by a Fabric capacity (e.g., `F2`)
- **Azure Functions Core Tools** (`npx rayfin dev functions apply`)

### Configure Secrets in Microsoft Fabric
Secrets are declared in `rayfin/rayfin.yml` and stored encrypted in Fabric's Rayfin Secret Store (`ctx.Secrets`):

```bash
npx rayfin secret set FOUNDRY_ENDPOINT
npx rayfin secret set FOUNDRY_API_KEY
npx rayfin secret set SLACK_WEBHOOK_URL
npx rayfin secret set SALESFORCE_INSTANCE_URL
npx rayfin secret set SALESFORCE_ACCESS_TOKEN
```

### Run Locally & Deploy

```bash
npm install
npm run typecheck
npm run build
npm test
npm run dev        # Local development
npx rayfin up      # Deploy to Microsoft Fabric
```
