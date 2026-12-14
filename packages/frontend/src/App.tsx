import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CaseIncidentRecord,
  SalesforceRawCase,
  SlackNotificationRecord,
} from '@rayfin-app/shared';
import { ActionDispatchTab } from './components/ActionDispatchTab';
import { ControlRoomTab } from './components/ControlRoomTab';
import { HomeFlowPage } from './components/HomeFlowPage';
import { SecretsConfigModal } from './components/SecretsConfigModal';
import { useAuth } from './hooks/auth.context';
import {
  groupClusters,
  localSimulationEnrichment,
  SIMULATED_SALESFORCE_CASES,
  type IncidentCluster,
} from './lib/incident-data';
import { getRayfinClient } from './lib/rayfin-client';

type ActiveTab = 'home' | 'control-room' | 'action-dispatch';

export function App() {
  const { session } = useAuth();
  const ownerId =
    (session as { user?: { id?: string; sub?: string } } | null)?.user?.id ??
    (session as { user?: { sub?: string } } | null)?.user?.sub ??
    'local-operator';

  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [cases, setCases] = useState<CaseIncidentRecord[]>([]);
  const [notifications, setNotifications] = useState<SlackNotificationRecord[]>(
    []
  );
  const [selectedClusterKey, setSelectedClusterKey] = useState<string | null>(
    null
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'info' | 'warning' | 'error';
    message: string;
  } | null>(null);
  const [secretsOpen, setSecretsOpen] = useState(false);
  const simIndexRef = useRef(0);
  const ingestingRef = useRef(false);
  const knownCaseNumbersRef = useRef<Set<string>>(new Set());
  const latestCreatedIsoRef = useRef<string>('');

  const clusters = useMemo(() => groupClusters(cases), [cases]);
  const unnotifiedCount = useMemo(
    () => clusters.filter((c) => !c.allNotified).length,
    [clusters]
  );
  const criticalOrHighCount = useMemo(
    () =>
      cases.filter((c) => c.severity === 'Critical' || c.severity === 'High')
        .length,
    [cases]
  );

  // Load persisted records from Rayfin Data API on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const client = await getRayfinClient();
        const [caseRes, notifRes] = await Promise.all([
          client.data.CaseIncident.select([
            'id',
            'caseNumber',
            'subject',
            'description',
            'accountName',
            'origin',
            'status',
            'sentiment',
            'sentimentScore',
            'severity',
            'impactedSystems',
            'clusterKey',
            'aiSummary',
            'notifiedSlack',
            'createdAt',
            'owner_id',
          ])
            .first(1000)
            .execute(),
          client.data.SlackNotification.select([
            'id',
            'clusterKey',
            'severity',
            'channel',
            'message',
            'deliveryStatus',
            'sentAt',
            'owner_id',
          ])
            .first(1000)
            .execute(),
        ]);
        if (cancelled) return;
        const rawLoaded = (caseRes ?? []).map((r) => ({
          ...r,
          notifiedSlack: Boolean(r.notifiedSlack),
          createdAt: new Date(r.createdAt),
        })) as CaseIncidentRecord[];

        const hasRealCases = rawLoaded.some(
          (c) => !c.caseNumber.startsWith('SF-409')
        );
        const uniqueByCase = new Map<string, CaseIncidentRecord>();
        const deleteIds: string[] = [];
        for (const c of rawLoaded) {
          const isClosed = c.status.toLowerCase() === 'closed';
          const isDemoWhenRealExists =
            hasRealCases && c.caseNumber.startsWith('SF-409');
          if (isClosed || isDemoWhenRealExists) {
            deleteIds.push(c.id);
            continue;
          }
          if (!uniqueByCase.has(c.caseNumber)) {
            uniqueByCase.set(c.caseNumber, c);
          } else {
            deleteIds.push(c.id);
          }
        }
        const loadedCases = Array.from(uniqueByCase.values());
        for (const c of loadedCases) {
          knownCaseNumbersRef.current.add(c.caseNumber);
          const iso = c.createdAt.toISOString();
          if (!latestCreatedIsoRef.current || iso > latestCreatedIsoRef.current) {
            latestCreatedIsoRef.current = iso;
          }
        }
        setCases(loadedCases);

        if (deleteIds.length > 0) {
          for (let i = 0; i < deleteIds.length; i += 10) {
            const chunk = deleteIds.slice(i, i + 10);
            void Promise.allSettled(
              chunk.map((id) => client.data.CaseIncident.delete({ id }))
            );
          }
        }
        setNotifications(
          (notifRes ?? []).map((r) => ({
            ...r,
            sentAt: new Date(r.sentAt),
          })) as SlackNotificationRecord[]
        );
      } catch (err) {
        if (cancelled) return;
        setStatusNotice({
          kind: 'info',
          message:
            err instanceof Error
              ? `Rayfin data service not connected (${err.message}). Running in local UI session—use "Simulate Case" to preview.`
              : 'Running in local UI session.',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enrichAndStoreCase = useCallback(
    async (raw: SalesforceRawCase) => {
      let sentiment = 'Neutral';
      let sentimentScore = 0;
      let severity = 'Medium';
      let impactedSystems: string[] = ['Core Platform'];
      let clusterKey = 'general-incident';
      let aiSummary = raw.subject;
      let usedSimulation = false;
      let fallbackReason: string | undefined;

      try {
        const client = await getRayfinClient();
        const analysis = await client.functions.analyzeSalesforceCase.invoke({
          caseNumber: raw.caseNumber,
          subject: raw.subject,
          description: raw.description,
          accountName: raw.accountName,
          origin: raw.origin,
        });

        if (analysis.ok) {
          sentiment = analysis.sentiment;
          sentimentScore = analysis.sentimentScore;
          severity = analysis.severity;
          impactedSystems = analysis.impactedSystems;
          clusterKey = analysis.clusterKey;
          aiSummary = analysis.aiSummary;
        } else {
          usedSimulation = true;
          fallbackReason = analysis.error ?? 'Foundry returned ok=false';
          const fallback = localSimulationEnrichment(raw);
          sentiment = fallback.sentiment;
          sentimentScore = fallback.sentimentScore;
          severity = fallback.severity;
          impactedSystems = fallback.impactedSystems;
          clusterKey = fallback.clusterKey;
          aiSummary = fallback.aiSummary;
        }
      } catch (err) {
        usedSimulation = true;
        fallbackReason = err instanceof Error ? err.message : String(err);
        const fallback = localSimulationEnrichment(raw);
        sentiment = fallback.sentiment;
        sentimentScore = fallback.sentimentScore;
        severity = fallback.severity;
        impactedSystems = fallback.impactedSystems;
        clusterKey = fallback.clusterKey;
        aiSummary = fallback.aiSummary;
      }

      const newRecord: CaseIncidentRecord = {
        id: crypto.randomUUID(),
        caseNumber: raw.caseNumber,
        subject: raw.subject,
        description: raw.description,
        accountName: raw.accountName,
        origin: raw.origin,
        status: raw.status,
        sentiment,
        sentimentScore,
        severity,
        impactedSystems: impactedSystems.join(', '),
        clusterKey,
        aiSummary,
        notifiedSlack: false,
        createdAt: new Date(raw.createdAt || Date.now()),
        owner_id: ownerId,
      };

      knownCaseNumbersRef.current.add(newRecord.caseNumber);
      const createdIso = newRecord.createdAt.toISOString();
      if (
        !latestCreatedIsoRef.current ||
        createdIso > latestCreatedIsoRef.current
      ) {
        latestCreatedIsoRef.current = createdIso;
      }

      const appendUnique = (prev: CaseIncidentRecord[], item: CaseIncidentRecord) =>
        prev.some((p) => p.caseNumber === item.caseNumber)
          ? prev
          : [item, ...prev];

      try {
        const client = await getRayfinClient();
        const saved = await client.data.CaseIncident.create(newRecord);
        const normalized = {
          ...saved,
          notifiedSlack: Boolean(saved.notifiedSlack),
          createdAt: new Date(saved.createdAt),
        };
        setCases((prev) => appendUnique(prev, normalized));
      } catch {
        setCases((prev) => appendUnique(prev, newRecord));
      }

      if (usedSimulation) {
        setStatusNotice({
          kind: 'warning',
          message: `Ingested ${raw.caseNumber} with local simulation triage (${fallbackReason ?? 'Foundry unavailable'}).`,
        });
      } else {
        setStatusNotice({
          kind: 'info',
          message: `Enriched ${raw.caseNumber} via Microsoft Foundry gpt-6 luna → ${severity} (${clusterKey}).`,
        });
      }
    },
    [ownerId]
  );

  const handleIngestLiveSalesforce = useCallback(async () => {
    if (ingestingRef.current) return;
    ingestingRef.current = true;
    setIsBusy(true);
    try {
      const client = await getRayfinClient();
      const res = await client.functions.fetchSalesforceCases.invoke({
        sinceIso: latestCreatedIsoRef.current,
        limit: 500,
      });
      if (!res.ok) {
        setStatusNotice({
          kind: 'warning',
          message:
            res.error ??
            'Salesforce credentials not configured. Open Secrets & Config or use Simulate Case.',
        });
        return;
      }
      const fresh = res.cases.filter(
        (c) => !knownCaseNumbersRef.current.has(c.caseNumber)
      );
      for (const c of fresh) {
        knownCaseNumbersRef.current.add(c.caseNumber);
      }
      const batchSize = 2;
      for (let i = 0; i < fresh.length; i += batchSize) {
        const batch = fresh.slice(i, i + batchSize);
        await Promise.all(batch.map((raw) => enrichAndStoreCase(raw)));
        if (i + batchSize < fresh.length) {
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      }
      if (fresh.length === 0) {
        setStatusNotice({
          kind: 'info',
          message: 'Salesforce stream checked—no new cases since last poll.',
        });
      }
    } catch (err) {
      setStatusNotice({
        kind: 'error',
        message:
          err instanceof Error
            ? `Salesforce ingest failed: ${err.message}`
            : 'Salesforce ingest failed.',
      });
    } finally {
      ingestingRef.current = false;
      setIsBusy(false);
    }
  }, [enrichAndStoreCase]);

  const handleSimulateCase = useCallback(async () => {
    setIsBusy(true);
    try {
      const idx = simIndexRef.current % SIMULATED_SALESFORCE_CASES.length;
      const template = SIMULATED_SALESFORCE_CASES[idx];
      const suffix = Math.floor(simIndexRef.current / SIMULATED_SALESFORCE_CASES.length);
      simIndexRef.current += 1;
      const raw: SalesforceRawCase = {
        ...template,
        caseNumber:
          suffix > 0 ? `${template.caseNumber}-${suffix}` : template.caseNumber,
        createdAt: new Date().toISOString(),
      };
      await enrichAndStoreCase(raw);
    } finally {
      setIsBusy(false);
    }
  }, [enrichAndStoreCase]);

  const handleLoadScenario = useCallback(async () => {
    setIsBusy(true);
    try {
      for (const raw of SIMULATED_SALESFORCE_CASES) {
        await enrichAndStoreCase({
          ...raw,
          createdAt: new Date().toISOString(),
        });
      }
    } finally {
      setIsBusy(false);
    }
  }, [enrichAndStoreCase]);
  const handleResetAndReingest = useCallback(async () => {
    if (ingestingRef.current) return;
    setIsBusy(true);
    try {
      const toDelete = [...cases];
      knownCaseNumbersRef.current.clear();
      latestCreatedIsoRef.current = '';
      setCases([]);

      try {
        const client = await getRayfinClient();
        for (let i = 0; i < toDelete.length; i += 10) {
          const chunk = toDelete.slice(i, i + 10);
          await Promise.allSettled(
            chunk.map((c) => client.data.CaseIncident.delete({ id: c.id }))
          );
        }
      } catch {
        // Local-only session
      }
    } finally {
      setIsBusy(false);
    }
    await handleIngestLiveSalesforce();
  }, [cases, handleIngestLiveSalesforce]);

  // Live streaming interval when toggled on
  useEffect(() => {
    if (!isStreaming) return;
    const timer = setInterval(() => {
      void handleIngestLiveSalesforce();
    }, 15000);
    return () => clearInterval(timer);
  }, [isStreaming, handleIngestLiveSalesforce]);

  const handleSendSlackAlert = async ({
    cluster,
    channel,
    customNote,
  }: {
    cluster: IncidentCluster;
    channel: string;
    customNote: string;
  }) => {
    let deliveryStatus: 'Sent' | 'Failed' = 'Sent';
    let errorDetail: string | undefined;

    try {
      const client = await getRayfinClient();
      const res = await client.functions.sendSlackClusterAlert.invoke({
        clusterKey: cluster.clusterKey,
        severity: cluster.maxSeverity,
        channel,
        impactedSystems: cluster.impactedSystems,
        caseCount: cluster.cases.length,
        summary: cluster.aiSummary,
        customNote,
      });
      if (!res.ok) {
        deliveryStatus = 'Failed';
        errorDetail = res.error;
      }
    } catch (err) {
      deliveryStatus = 'Failed';
      errorDetail =
        err instanceof Error ? err.message : 'Functions host unavailable';
    }

    const logRecord: SlackNotificationRecord = {
      id: crypto.randomUUID(),
      clusterKey: cluster.clusterKey,
      severity: cluster.maxSeverity,
      channel,
      message: customNote
        ? `${cluster.aiSummary} | Note: ${customNote}`
        : cluster.aiSummary,
      deliveryStatus:
        deliveryStatus === 'Sent'
          ? 'Sent'
          : errorDetail?.includes('SECRET_NOT_CONFIGURED')
            ? 'Simulated (No Webhook)'
            : 'Failed',
      sentAt: new Date(),
      owner_id: ownerId,
    };

    try {
      const client = await getRayfinClient();
      const savedLog = await client.data.SlackNotification.create(logRecord);
      setNotifications((prev) => [
        { ...savedLog, sentAt: new Date(savedLog.sentAt) },
        ...prev,
      ]);
    } catch {
      setNotifications((prev) => [logRecord, ...prev]);
    }

    // Mark cases in cluster as notified
    setCases((prev) =>
      prev.map((c) =>
        c.clusterKey === cluster.clusterKey ? { ...c, notifiedSlack: true } : c
      )
    );

    setStatusNotice({
      kind: deliveryStatus === 'Sent' ? 'info' : 'warning',
      message:
        deliveryStatus === 'Sent'
          ? `Slack alert dispatched to ${channel} for ${cluster.clusterKey}.`
          : `Slack webhook not configured (${errorDetail ?? 'local preview'}). Logged dispatch in audit table.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#f4f3ec] text-[#132e29]">
      {/* VidSatAI Dark Forest Header */}
      <header className="border-b border-[#24443c] bg-[#102b26] text-[#f4f3ec]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#d1ed8b] text-sm font-black tracking-tighter text-[#102b26]">
              VS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-[#f4f3ec]">
                  VidSatAI Incident Control Room
                </h1>
                <span className="rounded bg-[#d1ed8b] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#102b26]">
                  MS Fabric · Foundry gpt-6 luna
                </span>
              </div>
              <p className="text-xs text-[#b8c9bf]">
                Real-time Salesforce Case streaming, sentiment &amp; system-impact triage, and Slack dispatch
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsStreaming((s) => !s)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                isStreaming
                  ? 'border-[#d1ed8b] bg-[#d1ed8b] text-[#102b26]'
                  : 'border-[#2e5449] bg-[#08241e] text-[#f4f3ec] hover:border-[#d1ed8b]'
              }`}
            >
              {isStreaming ? '● Live Stream: ON (15s)' : '○ Live Stream: OFF'}
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleIngestLiveSalesforce()}
              className="rounded-md border border-[#2e5449] bg-[#08241e] px-3 py-1.5 text-xs font-semibold text-[#f4f3ec] transition hover:border-[#d1ed8b] disabled:opacity-60"
            >
              Ingest Live SF
            </button>

            <button
              type="button"
              disabled={isBusy || cases.length === 0}
              onClick={() => void handleResetAndReingest()}
              title="Clear existing cases and re-ingest fresh from Salesforce with gpt-6-luna"
              className="rounded-md border border-[#2e5449] bg-[#08241e] px-3 py-1.5 text-xs font-medium text-[#c6d6cb] transition hover:border-[#d1ed8b] hover:text-[#f4f3ec] disabled:opacity-50"
            >
              Re-ingest All
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleSimulateCase()}
              className="rounded-md bg-[#d1ed8b] px-3.5 py-1.5 text-xs font-semibold text-[#102b26] transition hover:brightness-95 disabled:opacity-60"
            >
              + Simulate Case
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleLoadScenario()}
              className="rounded-md border border-[#d1ed8b]/50 bg-[#08241e] px-3 py-1.5 text-xs font-semibold text-[#d1ed8b] transition hover:border-[#d1ed8b] disabled:opacity-60"
            >
              Load 5-Case Scenario
            </button>

            <button
              type="button"
              onClick={() => setSecretsOpen(true)}
              className="rounded-md border border-[#2e5449] px-3 py-1.5 text-xs font-medium text-[#c6d6cb] transition hover:border-[#d1ed8b] hover:text-[#f4f3ec]"
            >
              Secrets &amp; Config
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-2 px-5">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === 'home'
                ? 'border-[#d1ed8b] text-[#d1ed8b]'
                : 'border-transparent text-[#b8c9bf] hover:text-[#f4f3ec]'
            }`}
          >
            Home · Live Flow
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('control-room')}
            className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === 'control-room'
                ? 'border-[#d1ed8b] text-[#d1ed8b]'
                : 'border-transparent text-[#b8c9bf] hover:text-[#f4f3ec]'
            }`}
          >
            Control Room &amp; Impact Graph
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('action-dispatch')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === 'action-dispatch'
                ? 'border-[#d1ed8b] text-[#d1ed8b]'
                : 'border-transparent text-[#b8c9bf] hover:text-[#f4f3ec]'
            }`}
          >
            Action &amp; Slack Dispatch
            {unnotifiedCount > 0 && (
              <span className="rounded-full bg-[#ad3b23] px-2 py-0.5 text-[10px] font-bold text-white">
                {unnotifiedCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-5 py-6">
        {statusNotice && (
          <div
            className={`mb-5 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs ${
              statusNotice.kind === 'error'
                ? 'border-[#ad3b23] bg-[#ad3b23]/10 text-[#ad3b23]'
                : statusNotice.kind === 'warning'
                  ? 'border-[#d97706] bg-[#d97706]/10 text-[#132e29]'
                  : 'border-[#c9d2c6] bg-white text-[#132e29]'
            }`}
          >
            <span>{statusNotice.message}</span>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'home' ? (
          <HomeFlowPage
            caseCount={cases.length}
            criticalOrHighCount={criticalOrHighCount}
            clusterCount={clusters.length}
            notificationCount={notifications.length}
            isStreaming={isStreaming}
            onEnterDashboard={() => setActiveTab('control-room')}
            onEnterActions={() => setActiveTab('action-dispatch')}
          />
        ) : activeTab === 'control-room' ? (
          <ControlRoomTab
            cases={cases}
            clusters={clusters}
            selectedClusterKey={selectedClusterKey}
            onSelectCluster={setSelectedClusterKey}
            onJumpToAction={(clusterKey) => {
              setSelectedClusterKey(clusterKey);
              setActiveTab('action-dispatch');
            }}
          />
        ) : (
          <ActionDispatchTab
            clusters={clusters}
            notifications={notifications}
            highlightedClusterKey={selectedClusterKey}
            onSendSlackAlert={handleSendSlackAlert}
          />
        )}
      </main>

      <SecretsConfigModal
        open={secretsOpen}
        onClose={() => setSecretsOpen(false)}
      />
    </div>
  );
}

export default App;
