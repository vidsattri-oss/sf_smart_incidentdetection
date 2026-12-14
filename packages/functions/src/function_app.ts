import {
  RayfinContext,
  UserDataFunctions,
} from '@microsoft/fabric-user-data-functions';
import type {
  SalesforceRawCase,
  SentimentLabel,
  SeverityLevel,
} from '@rayfin-app/shared';

const udf = new UserDataFunctions();

function readSecret(ctx: RayfinContext, name: string): string | undefined {
  try {
    const registry = ctx.Secrets as unknown as Record<string, string | undefined>;
    const val = registry?.[name];
    return val && val.trim().length > 0 ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}

function normalizeSeverity(value: unknown): SeverityLevel {
  const s = String(value ?? '').trim().toLowerCase();
  if (s === 'critical' || s === 'p1') return 'Critical';
  if (s === 'high' || s === 'p2') return 'High';
  if (s === 'low' || s === 'p4') return 'Low';
  return 'Medium';
}

function normalizeSentiment(value: unknown): SentimentLabel {
  const s = String(value ?? '').trim().toLowerCase();
  if (s === 'urgent') return 'Urgent';
  if (s === 'frustrated') return 'Frustrated';
  if (s === 'negative') return 'Negative';
  if (s === 'positive') return 'Positive';
  return 'Neutral';
}

/**
 * Enriches an incoming Salesforce Case with sentiment, impacted systems,
 * severity, and cluster grouping via Microsoft Foundry LLM (gpt-6 / luna).
 */
udf.func(
  'analyzeSalesforceCase',
  async (
    ctx: RayfinContext,
    caseNumber: string,
    subject: string,
    description: string,
    accountName: string,
    origin: string
  ): Promise<{
    ok: boolean;
    source: 'foundry-gpt-6-luna' | 'unconfigured';
    sentiment: 'Urgent' | 'Frustrated' | 'Negative' | 'Neutral' | 'Positive';
    sentimentScore: number;
    severity: 'Critical' | 'High' | 'Medium' | 'Low';
    impactedSystems: string[];
    clusterKey: string;
    aiSummary: string;
    error?: string;
  }> => {
    const endpoint = readSecret(ctx, 'FOUNDRY_ENDPOINT');
    const apiKey = readSecret(ctx, 'FOUNDRY_API_KEY');

    if (!endpoint || !apiKey) {
      return {
        ok: false,
        source: 'unconfigured',
        sentiment: 'Neutral',
        sentimentScore: 0,
        severity: 'Medium',
        impactedSystems: ['Unclassified'],
        clusterKey: 'Unconfigured-Foundry-Triage',
        aiSummary:
          'Microsoft Foundry secrets (FOUNDRY_ENDPOINT, FOUNDRY_API_KEY) are not configured yet.',
        error: 'SECRET_NOT_CONFIGURED: Configure FOUNDRY_ENDPOINT and FOUNDRY_API_KEY via npx rayfin secret set.',
      };
    }

    const systemPrompt = [
      'You are an Incident Control Room AI triage analyst (Microsoft Foundry gpt-6 luna).',
      'Analyze the Salesforce support case and return ONLY valid JSON with keys:',
      '- sentiment: one of "Urgent", "Frustrated", "Negative", "Neutral", "Positive"',
      '- sentimentScore: number between -1.0 (most negative) and 1.0 (most positive)',
      '- severity: one of "Critical", "High", "Medium", "Low"',
      '- impactedSystems: array of 1-4 concise system/service names (e.g. ["Auth SSO", "OneLake Sync", "Billing API", "Slack Gateway", "CRM Core"])',
      '- clusterKey: concise kebab-case cluster identifier (e.g. "auth-sso-outage", "billing-api-latency")',
      '- aiSummary: 1-2 sentence executive incident summary for the control room.',
    ].join('\n');

    try {
      const normalizedBase = endpoint.replace(/\/+$/, '');
      const usesChatCompletions = normalizedBase.endsWith('/chat/completions');
      const targetUrl = usesChatCompletions || normalizedBase.endsWith('/responses')
        ? normalizedBase
        : `${normalizedBase}/responses`;

      const userCaseJson = JSON.stringify({
        caseNumber,
        accountName,
        origin,
        subject,
        description,
      });

      const requestBody = usesChatCompletions
        ? {
            model: 'gpt-6-luna',
            temperature: 0.1,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userCaseJson },
            ],
          }
        : {
            model: 'gpt-6-luna',
            input: `${systemPrompt}\n\nCase JSON:\n${userCaseJson}`,
          };

      let response: Response | undefined;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        response = await fetch(targetUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': apiKey,
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(requestBody),
        });

        if (
          response.status !== 429 &&
          response.status !== 503 &&
          response.status !== 504
        ) {
          break;
        }

        const retryAfterHeader = response.headers.get('retry-after');
        const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const delayMs = Number.isFinite(retryAfterSec)
          ? Math.max(retryAfterSec * 1000, 1000)
          : Math.min(1500 * Math.pow(2, attempt) + Math.floor(Math.random() * 500), 20000);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }

      if (!response) {
        return {
          ok: false,
          source: 'foundry-gpt-6-luna',
          sentiment: 'Neutral',
          sentimentScore: 0,
          severity: 'Medium',
          impactedSystems: ['Unclassified'],
          clusterKey: 'foundry-error',
          aiSummary: 'Foundry model call failed.',
          error: 'No response from Foundry endpoint.',
        };
      }

      if (!response.ok) {
        const text = await response.text();
        return {
          ok: false,
          source: 'foundry-gpt-6-luna',
          sentiment: 'Neutral',
          sentimentScore: 0,
          severity: 'Medium',
          impactedSystems: ['Unclassified'],
          clusterKey: 'foundry-error',
          aiSummary: 'Foundry model call failed.',
          error: `Foundry HTTP ${response.status}: ${text.slice(0, 240)}`,
        };
      }

      const payload = (await response.json()) as {
        output_text?: string;
        output?: Array<{
          type?: string;
          content?: Array<{ type?: string; text?: string }>;
        }>;
        choices?: Array<{ message?: { content?: string } }>;
      };
      const outputTextFromArray = payload.output
        ?.flatMap((item) => item.content ?? [])
        .find((c) => typeof c.text === 'string' && c.text.trim().length > 0)
        ?.text;
      const rawContent = (
        payload.output_text ??
        outputTextFromArray ??
        payload.choices?.[0]?.message?.content ??
        '{}'
      )
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(rawContent) as Record<string, unknown>;

      const systems = Array.isArray(parsed.impactedSystems)
        ? parsed.impactedSystems.map((s) => String(s)).filter(Boolean).slice(0, 4)
        : ['Core Platform'];

      const rawScore = Number(parsed.sentimentScore);
      const sentimentScore = Number.isFinite(rawScore)
        ? Math.max(-1, Math.min(1, rawScore))
        : -0.4;

      return {
        ok: true,
        source: 'foundry-gpt-6-luna',
        sentiment: normalizeSentiment(parsed.sentiment),
        sentimentScore,
        severity: normalizeSeverity(parsed.severity),
        impactedSystems: systems.length > 0 ? systems : ['Core Platform'],
        clusterKey: String(parsed.clusterKey ?? 'general-incident').slice(0, 120),
        aiSummary: String(parsed.aiSummary ?? subject).slice(0, 1000),
      };
    } catch (err) {
      return {
        ok: false,
        source: 'foundry-gpt-6-luna',
        sentiment: 'Neutral',
        sentimentScore: 0,
        severity: 'Medium',
        impactedSystems: ['Unclassified'],
        clusterKey: 'foundry-error',
        aiSummary: 'Foundry enrichment failed.',
        error: err instanceof Error ? err.message : 'Unknown Foundry error',
      };
    }
  },
  []
);

/**
 * Queries recent Salesforce Cases via the Salesforce REST API for live
 * streaming / polling into the Control Room pipeline.
 */
udf.func(
  'fetchSalesforceCases',
  async (
    ctx: RayfinContext,
    sinceIso: string,
    limit: number
  ): Promise<{
    ok: boolean;
    cases: Array<{
      caseNumber: string;
      subject: string;
      description: string;
      accountName: string;
      origin: string;
      status: string;
      createdAt: string;
    }>;
    error?: string;
  }> => {
    const instanceUrl = readSecret(ctx, 'SALESFORCE_INSTANCE_URL');
    const accessToken = readSecret(ctx, 'SALESFORCE_ACCESS_TOKEN');

    if (!instanceUrl || !accessToken) {
      return {
        ok: false,
        cases: [],
        error:
          'SECRET_NOT_CONFIGURED: Configure SALESFORCE_INSTANCE_URL and SALESFORCE_ACCESS_TOKEN via npx rayfin secret set.',
      };
    }

    const boundedLimit = Math.min(Math.max(limit || 200, 1), 2000);
    const conditions = ['IsClosed = false'];
    if (sinceIso) {
      conditions.push(`CreatedDate >= ${sinceIso.replace(/[^0-9TZ:.\-+]/g, '')}`);
    }
    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const soql = `SELECT CaseNumber, Subject, Description, Account.Name, Origin, Status, CreatedDate FROM Case ${whereClause} ORDER BY CreatedDate DESC LIMIT ${boundedLimit}`;
    const url = `${instanceUrl.replace(/\/$/, '')}/services/data/v61.0/query?q=${encodeURIComponent(soql)}`;

    try {
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        const text = await response.text();
        return {
          ok: false,
          cases: [],
          error: `Salesforce HTTP ${response.status}: ${text.slice(0, 240)}`,
        };
      }

      const data = (await response.json()) as {
        records?: Array<{
          CaseNumber?: string;
          Subject?: string;
          Description?: string;
          Account?: { Name?: string } | null;
          Origin?: string;
          Status?: string;
          CreatedDate?: string;
        }>;
      };

      const cases: SalesforceRawCase[] = (data.records ?? []).map((rec) => ({
        caseNumber: rec.CaseNumber ?? 'UNKNOWN',
        subject: rec.Subject ?? 'Untitled Salesforce Case',
        description: rec.Description ?? '',
        accountName: rec.Account?.Name ?? 'Enterprise Account',
        origin: rec.Origin ?? 'Web',
        status: rec.Status ?? 'New',
        createdAt: rec.CreatedDate ?? new Date().toISOString(),
      }));

      return { ok: true, cases };
    } catch (err) {
      return {
        ok: false,
        cases: [],
        error: err instanceof Error ? err.message : 'Salesforce fetch failed',
      };
    }
  },
  []
);

/**
 * Dispatches a cluster-level incident notice to Slack via Incoming Webhook.
 */
udf.func(
  'sendSlackClusterAlert',
  async (
    ctx: RayfinContext,
    clusterKey: string,
    severity: string,
    channel: string,
    impactedSystems: string[],
    caseCount: number,
    summary: string,
    customNote: string
  ): Promise<{
    ok: boolean;
    deliveryStatus: 'Sent' | 'Failed';
    timestamp: string;
    error?: string;
  }> => {
    const level = normalizeSeverity(severity);
    const webhookUrl = readSecret(ctx, 'SLACK_WEBHOOK_URL');
    const timestamp = new Date().toISOString();

    if (!webhookUrl) {
      return {
        ok: false,
        deliveryStatus: 'Failed',
        timestamp,
        error:
          'SECRET_NOT_CONFIGURED: Configure SLACK_WEBHOOK_URL via npx rayfin secret set.',
      };
    }

    const severityEmoji: Record<SeverityLevel, string> = {
      Critical: ':rotating_light:',
      High: ':warning:',
      Medium: ':large_yellow_circle:',
      Low: ':information_source:',
    };

    const blocks = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: `${severityEmoji[level]} [${level.toUpperCase()}] Cluster Alert: ${clusterKey}`,
        },
      },
      {
        type: 'section',
        fields: [
          { type: 'mrkdwn', text: `*Channel:*\n${channel}` },
          { type: 'mrkdwn', text: `*Affected Cases:*\n${caseCount}` },
          {
            type: 'mrkdwn',
            text: `*Impacted Systems:*\n${impactedSystems.join(', ') || 'N/A'}`,
          },
          { type: 'mrkdwn', text: `*Dispatched:*\n${timestamp}` },
        ],
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*AI Incident Summary (Foundry gpt-6 luna):*\n${summary}${
            customNote ? `\n\n*Responder Note:*\n${customNote}` : ''
          }`,
        },
      },
    ];

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel,
          text: `[${level}] ${clusterKey} (${caseCount} cases): ${summary}`,
          blocks,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        return {
          ok: false,
          deliveryStatus: 'Failed',
          timestamp,
          error: `Slack HTTP ${response.status}: ${text.slice(0, 200)}`,
        };
      }

      return {
        ok: true,
        deliveryStatus: 'Sent',
        timestamp,
      };
    } catch (err) {
      return {
        ok: false,
        deliveryStatus: 'Failed',
        timestamp,
        error: err instanceof Error ? err.message : 'Slack dispatch failed',
      };
    }
  },
  []
);
