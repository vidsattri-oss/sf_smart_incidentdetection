import type { DataTable } from '@microsoft/fabric-visuals-core';
import type {
  CaseIncidentRecord,
  SalesforceRawCase,
  SentimentLabel,
  SeverityLevel,
  SlackNotificationRecord,
} from '@rayfin-app/shared';

export interface IncidentCluster {
  clusterKey: string;
  maxSeverity: SeverityLevel;
  avgSentimentScore: number;
  dominantSentiment: SentimentLabel;
  impactedSystems: string[];
  accounts: string[];
  cases: CaseIncidentRecord[];
  aiSummary: string;
  allNotified: boolean;
}

const SEVERITY_RANK: Record<SeverityLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function normalizeSeverity(value: string): SeverityLevel {
  const s = value.trim().toLowerCase();
  if (s === 'critical') return 'Critical';
  if (s === 'high') return 'High';
  if (s === 'low') return 'Low';
  return 'Medium';
}

export function normalizeSentiment(value: string): SentimentLabel {
  const s = value.trim().toLowerCase();
  if (s === 'urgent') return 'Urgent';
  if (s === 'frustrated') return 'Frustrated';
  if (s === 'negative') return 'Negative';
  if (s === 'positive') return 'Positive';
  return 'Neutral';
}

export function parseSystems(impactedSystems: string): string[] {
  return impactedSystems
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function defaultSlackChannelForSeverity(severity: SeverityLevel): string {
  switch (severity) {
    case 'Critical':
      return '#inc-critical-ops';
    case 'High':
      return '#inc-high-priority';
    default:
      return '#inc-triage-feed';
  }
}

export function groupClusters(cases: CaseIncidentRecord[]): IncidentCluster[] {
  const byKey = new Map<string, CaseIncidentRecord[]>();
  for (const item of cases) {
    const key = item.clusterKey || 'general-incident';
    const list = byKey.get(key) ?? [];
    list.push(item);
    byKey.set(key, list);
  }

  const clusters: IncidentCluster[] = [];
  for (const [clusterKey, items] of byKey.entries()) {
    let maxSeverity: SeverityLevel = 'Low';
    let scoreSum = 0;
    const systemSet = new Set<string>();
    const accountSet = new Set<string>();
    const sentimentCounts = new Map<SentimentLabel, number>();

    for (const item of items) {
      const sev = normalizeSeverity(item.severity);
      if (SEVERITY_RANK[sev] > SEVERITY_RANK[maxSeverity]) {
        maxSeverity = sev;
      }
      scoreSum += Number(item.sentimentScore) || 0;
      for (const sys of parseSystems(item.impactedSystems)) {
        systemSet.add(sys);
      }
      if (item.accountName) accountSet.add(item.accountName);
      const sent = normalizeSentiment(item.sentiment);
      sentimentCounts.set(sent, (sentimentCounts.get(sent) ?? 0) + 1);
    }

    let dominantSentiment: SentimentLabel = 'Neutral';
    let bestCount = -1;
    for (const [label, count] of sentimentCounts.entries()) {
      if (count > bestCount) {
        bestCount = count;
        dominantSentiment = label;
      }
    }

    clusters.push({
      clusterKey,
      maxSeverity,
      avgSentimentScore: items.length > 0 ? scoreSum / items.length : 0,
      dominantSentiment,
      impactedSystems: Array.from(systemSet),
      accounts: Array.from(accountSet),
      cases: items,
      aiSummary: items[0]?.aiSummary ?? '',
      allNotified: items.every((c) => c.notifiedSlack),
    });
  }

  return clusters.sort(
    (a, b) =>
      SEVERITY_RANK[b.maxSeverity] - SEVERITY_RANK[a.maxSeverity] ||
      b.cases.length - a.cases.length
  );
}

export function buildSeverityDataTable(cases: CaseIncidentRecord[]): DataTable {
  const counts = new Map<string, number>();
  for (const c of cases) {
    const sev = normalizeSeverity(c.severity);
    const systems = parseSystems(c.impactedSystems);
    const primarySystem = systems[0] ?? 'Core Platform';
    const key = `${primarySystem}|||${sev}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const rows: unknown[][] = [];
  for (const [key, count] of counts.entries()) {
    const [system, severity] = key.split('|||');
    rows.push([system, severity, count]);
  }

  return {
    columns: [
      { name: 'system', displayName: 'Impacted System' },
      { name: 'severity', displayName: 'Severity' },
      { name: 'incidents', displayName: 'Incidents' },
    ],
    rows,
  };
}

export function buildNotificationDataTable(
  logs: SlackNotificationRecord[]
): DataTable {
  return {
    columns: [
      { name: 'sentAt', displayName: 'Sent At' },
      { name: 'clusterKey', displayName: 'Cluster' },
      { name: 'severity', displayName: 'Severity' },
      { name: 'channel', displayName: 'Slack Channel' },
      { name: 'deliveryStatus', displayName: 'Status' },
      { name: 'message', displayName: 'Summary' },
    ],
    rows: logs.map((l) => [
      new Date(l.sentAt).toLocaleString(),
      l.clusterKey,
      l.severity,
      l.channel,
      l.deliveryStatus,
      l.message,
    ]),
  };
}

export const SIMULATED_SALESFORCE_CASES: SalesforceRawCase[] = [
  {
    caseNumber: 'SF-40912',
    subject: 'Entra SSO logins timing out across North America tenant',
    description:
      'Multiple enterprise users report 504 gateway timeouts during SAML token exchange since 14:15 UTC. Blocking production access.',
    accountName: 'Northstar Logistics',
    origin: 'Phone',
    status: 'Escalated',
    createdAt: new Date().toISOString(),
  },
  {
    caseNumber: 'SF-40913',
    subject: 'OneLake Delta sync stalled on Lakehouse ingestion pipeline',
    description:
      'Incremental parquet mirror jobs have been queued for 45 minutes with throttling errors on the Fabric capacity.',
    accountName: 'MapleLeaf Financial',
    origin: 'Web',
    status: 'New',
    createdAt: new Date().toISOString(),
  },
  {
    caseNumber: 'SF-40914',
    subject: 'Invoice webhook retries causing duplicate Slack billing alerts',
    description:
      'Stripe-to-CRM billing webhook is returning 429 and retrying every 30s, flooding finance channels.',
    accountName: 'Boreal Retail Group',
    origin: 'Email',
    status: 'Working',
    createdAt: new Date().toISOString(),
  },
  {
    caseNumber: 'SF-40915',
    subject: 'SSO MFA prompt loop on mobile Safari',
    description:
      'Field technicians cannot complete Entra MFA redirect in Safari; redirects back to login screen.',
    accountName: 'Cascade Energy',
    origin: 'Chat',
    status: 'Escalated',
    createdAt: new Date().toISOString(),
  },
  {
    caseNumber: 'SF-40916',
    subject: 'Dashboard export to PDF slightly clipped on wide tables',
    description:
      'Minor layout clipping on 14-column financial summary export. Workaround available via CSV.',
    accountName: 'Pacific Health Partners',
    origin: 'Web',
    status: 'New',
    createdAt: new Date().toISOString(),
  },
];

export function localSimulationEnrichment(raw: SalesforceRawCase): {
  sentiment: SentimentLabel;
  sentimentScore: number;
  severity: SeverityLevel;
  impactedSystems: string[];
  clusterKey: string;
  aiSummary: string;
} {
  const text = `${raw.subject} ${raw.description}`.toLowerCase();
  if (text.includes('sso') || text.includes('saml') || text.includes('mfa')) {
    return {
      sentiment: 'Urgent',
      sentimentScore: -0.88,
      severity: 'Critical',
      impactedSystems: ['Auth SSO', 'Identity Gateway', 'CRM Core'],
      clusterKey: 'auth-sso-outage',
      aiSummary: `[Simulated Triage] ${raw.accountName} reports authentication/SSO disruption blocking user sign-in.`,
    };
  }
  if (text.includes('onelake') || text.includes('fabric') || text.includes('sync')) {
    return {
      sentiment: 'Frustrated',
      sentimentScore: -0.64,
      severity: 'High',
      impactedSystems: ['OneLake Sync', 'Fabric Capacity'],
      clusterKey: 'onelake-sync-delay',
      aiSummary: `[Simulated Triage] ${raw.accountName} experiencing OneLake ingestion queueing and capacity throttling.`,
    };
  }
  if (text.includes('billing') || text.includes('invoice') || text.includes('429')) {
    return {
      sentiment: 'Negative',
      sentimentScore: -0.52,
      severity: 'High',
      impactedSystems: ['Billing API', 'Slack Gateway'],
      clusterKey: 'billing-webhook-429',
      aiSummary: `[Simulated Triage] ${raw.accountName} hit 429 rate-limiting on billing webhook retries.`,
    };
  }
  return {
    sentiment: 'Neutral',
    sentimentScore: -0.1,
    severity: 'Low',
    impactedSystems: ['Reporting UI'],
    clusterKey: 'reporting-export-layout',
    aiSummary: `[Simulated Triage] ${raw.accountName} reported minor UI export formatting issue with workaround.`,
  };
}
