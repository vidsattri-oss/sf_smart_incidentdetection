import React, { useMemo, useState } from 'react';
import { DataGrid } from '@microsoft/fabric-datagrid';
import { useCssTheme } from '@microsoft/fabric-visuals';
import type { SlackNotificationRecord } from '@rayfin-app/shared';
import {
  buildNotificationDataTable,
  defaultSlackChannelForSeverity,
  type IncidentCluster,
} from '../lib/incident-data';

interface ActionDispatchTabProps {
  clusters: IncidentCluster[];
  notifications: SlackNotificationRecord[];
  highlightedClusterKey: string | null;
  onSendSlackAlert: (params: {
    cluster: IncidentCluster;
    channel: string;
    customNote: string;
  }) => Promise<void>;
}

const SEVERITY_BORDER: Record<string, string> = {
  Critical: 'border-l-4 border-l-[#ad3b23]',
  High: 'border-l-4 border-l-[#d97706]',
  Medium: 'border-l-4 border-l-[#51645b]',
  Low: 'border-l-4 border-l-[#102b26]',
};

export const ActionDispatchTab: React.FC<ActionDispatchTabProps> = ({
  clusters,
  notifications,
  highlightedClusterKey,
  onSendSlackAlert,
}) => {
  const theme = useCssTheme();
  const [channelOverrides, setChannelOverrides] = useState<
    Record<string, string>
  >({});
  const [noteOverrides, setNoteOverrides] = useState<Record<string, string>>(
    {}
  );
  const [sendingKey, setSendingKey] = useState<string | null>(null);

  const notificationTable = useMemo(
    () => buildNotificationDataTable(notifications),
    [notifications]
  );

  const handleDispatch = async (cluster: IncidentCluster) => {
    const channel =
      channelOverrides[cluster.clusterKey] ??
      defaultSlackChannelForSeverity(cluster.maxSeverity);
    const customNote = noteOverrides[cluster.clusterKey] ?? '';
    setSendingKey(cluster.clusterKey);
    try {
      await onSendSlackAlert({ cluster, channel, customNote });
    } finally {
      setSendingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#132e29]">
              Cluster Action &amp; Slack Dispatch
            </h2>
            <p className="text-xs text-[#51645b]">
              Send targeted Slack channel notifications per incident cluster,
              prioritized by severity
            </p>
          </div>
          <span className="rounded-full bg-[#e9ece4] px-3 py-1 text-xs font-medium text-[#102b26]">
            {clusters.length} active{' '}
            {clusters.length === 1 ? 'cluster' : 'clusters'}
          </span>
        </div>

        {clusters.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#c9d2c6] p-8 text-center text-sm text-[#51645b]">
            No incident clusters available yet. Stream or simulate Salesforce
            cases first.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {clusters.map((cluster) => {
              const isHighlighted =
                highlightedClusterKey === cluster.clusterKey;
              const channelValue =
                channelOverrides[cluster.clusterKey] ??
                defaultSlackChannelForSeverity(cluster.maxSeverity);
              const noteValue = noteOverrides[cluster.clusterKey] ?? '';
              const isSending = sendingKey === cluster.clusterKey;

              return (
                <div
                  key={cluster.clusterKey}
                  className={`rounded-xl border border-[#c9d2c6] bg-[#f4f3ec]/60 p-4 transition ${
                    SEVERITY_BORDER[cluster.maxSeverity] ?? ''
                  } ${isHighlighted ? 'ring-2 ring-[#102b26]' : ''}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#102b26]">
                          {cluster.clusterKey}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            cluster.maxSeverity === 'Critical'
                              ? 'bg-[#ad3b23] text-white'
                              : cluster.maxSeverity === 'High'
                                ? 'bg-[#d97706] text-white'
                                : 'bg-[#102b26] text-[#d1ed8b]'
                          }`}
                        >
                          {cluster.maxSeverity}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#51645b]">
                        {cluster.cases.length}{' '}
                        {cluster.cases.length === 1 ? 'case' : 'cases'} ·
                        Sentiment: {cluster.dominantSentiment} (
                        {cluster.avgSentimentScore.toFixed(2)})
                      </div>
                    </div>

                    {cluster.allNotified && (
                      <span className="rounded-md bg-[#d1ed8b] px-2.5 py-1 text-[11px] font-semibold text-[#102b26]">
                        Slack Notified
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-xs text-[#132e29]">
                    {cluster.aiSummary}
                  </p>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {cluster.impactedSystems.map((sys) => (
                      <span
                        key={sys}
                        className="rounded border border-[#c9d2c6] bg-white px-2 py-0.5 text-[11px] font-medium text-[#102b26]"
                      >
                        {sys}
                      </span>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-[#c9d2c6] pt-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#51645b]">
                        Slack Channel
                      </label>
                      <input
                        type="text"
                        value={channelValue}
                        onChange={(e) =>
                          setChannelOverrides((prev) => ({
                            ...prev,
                            [cluster.clusterKey]: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-[#c9d2c6] bg-white px-2.5 py-1.5 text-xs text-[#132e29]"
                        placeholder="#inc-critical-ops"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-[#51645b]">
                        Responder Note (optional)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) =>
                            setNoteOverrides((prev) => ({
                              ...prev,
                              [cluster.clusterKey]: e.target.value,
                            }))
                          }
                          className="w-full rounded-md border border-[#c9d2c6] bg-white px-2.5 py-1.5 text-xs text-[#132e29]"
                          placeholder="e.g., On-call SRE paged, investigating SAML gateway"
                        />
                        <button
                          type="button"
                          disabled={isSending}
                          onClick={() => void handleDispatch(cluster)}
                          className="shrink-0 rounded-md bg-[#102b26] px-3.5 py-1.5 text-xs font-semibold text-[#d1ed8b] transition hover:bg-[#08241e] disabled:opacity-60"
                        >
                          {isSending ? 'Sending…' : 'Send to Slack'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Slack Notification Audit Log */}
      <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
        <div className="mb-3">
          <h3 className="text-base font-semibold tracking-tight text-[#132e29]">
            Slack Notification Audit Log
          </h3>
          <p className="text-xs text-[#51645b]">
            Recorded dispatches across incident clusters
          </p>
        </div>

        {notifications.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#c9d2c6] p-6 text-center text-xs text-[#51645b]">
            No Slack notifications dispatched yet.
          </div>
        ) : (
          <DataGrid data={notificationTable} theme={theme} />
        )}
      </div>
    </div>
  );
};
