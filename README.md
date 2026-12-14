# VidSatAI Incident Control Room — Smart Salesforce Incident Detection

Real-time **Salesforce Case** streaming, AI triage with **Microsoft Foundry (`gpt-6-luna`)**, live **Control Room & System Impact Graph**, and severity-based **Slack** cluster notifications — built on **Microsoft Fabric** using **Microsoft Rayfin**.

## Live Incident Flow

![Live Incident Intelligence River Flow](./assets/river-flow.gif)

## Live Demo

![VidSatAI Incident Control Room Demo](./assets/demo.gif)

*(1m 53s walkthrough of live Salesforce Case ingestion, `gpt-6-luna` triage, Control Room impact graph, and Slack alert dispatch.)*

---

## Key Capabilities

- **Incremental Salesforce Case Streaming (`fetchSalesforceCases`)**
  - Queries open Salesforce Cases (`IsClosed = false`) using a `sinceIso` watermark and `caseNumber` deduplication so only new incidents are ingested.
  - Prevents overlapping stream polls with a concurrency lock and automatically prunes closed, demo, or duplicate records on load with zero extra LLM calls.
- **Pre-Plot AI Triage (`analyzeSalesforceCase`)**
  - Calls **Microsoft Foundry (`gpt-6-luna`)** via the OpenAI Responses API (`/openai/v1/responses`) with automatic `Retry-After` / exponential backoff on `429` / `503` / `504`.
  - Scores **sentiment** & **sentiment score** (`-1.0` to `+1.0`), classifies **severity** (`Critical`, `High`, `Medium`, `Low`), identifies **impacted systems**, groups related incidents under a **`clusterKey`**, and generates an executive summary before plotting.
- **Control Room & Impact Graph (`ControlRoomTab` + `SystemImpactGraph`)**
  - **KPIs:** Active Cases, Critical/High Alerts, Average Sentiment, and Impacted Systems.
  - **Organization & System Impact Graph:** Interactive SVG topology mapping Salesforce Accounts → Impacted Systems → Incident Clusters.
  - **Severity Across Plan:** Vega-Lite stacked bar chart (`@microsoft/fabric-visuals`) with severity filter pills (`All`, `Critical`, `High`, `Medium`, `Low`).
- **Action & Slack Dispatch (`ActionDispatchTab`)**
  - Groups incidents by `clusterKey` with severity-routed default Slack channels (`#inc-critical-ops`, `#inc-high-priority`, `#inc-triage-feed`).
  - Dispatches formatted Slack Block Kit alerts via `sendSlackClusterAlert` and logs every dispatch in `SlackNotification` (`@microsoft/fabric-datagrid`).

---

## Architecture & Project Structure

- **Infrastructure:** Azure Resource Group (`rg-fabric-app`) + Microsoft Fabric `F2` Capacity (`fabricappf2`)
- **Backend:** Rayfin AppBackend (`MSSQL` + Data API Builder GraphQL + Fabric User Data Functions)
- **Secrets:** Encrypted in Microsoft Fabric's Rayfin Secret Store (`ctx.Secrets`)
- **Theme:** Styled with [VidSatAI](https://vidsatai.com/) design tokens (`#08241e`, `#102b26`, `#f4f3ec`, `#d1ed8b`, `#ad3b23`)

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

---

## Microsoft Learn & Rayfin Resources

- [Microsoft Fabric Documentation (Microsoft Learn)](https://learn.microsoft.com/fabric/)
- [Microsoft Fabric Capacities & Licensing (Microsoft Learn)](https://learn.microsoft.com/fabric/enterprise/licenses)
- [Microsoft Fabric User Data Functions Overview (Microsoft Learn)](https://learn.microsoft.com/fabric/data-engineering/user-data-functions-overview)
- [Microsoft Rayfin on GitHub](https://github.com/microsoft/rayfin)
