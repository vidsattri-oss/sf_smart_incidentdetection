import React, { useMemo, useState } from 'react';
import { VegaVisual, useCssTheme } from '@microsoft/fabric-visuals';
import type { VisualizationSpec } from '@microsoft/fabric-visuals';
import type { CaseIncidentRecord, SeverityLevel } from '@rayfin-app/shared';
import {
  buildSeverityDataTable,
  groupClusters,
  parseSystems,
  type IncidentCluster,
} from '../lib/incident-data';
import { SystemImpactGraph } from './SystemImpactGraph';

interface ControlRoomTabProps {
  cases: CaseIncidentRecord[];
  clusters: IncidentCluster[];
  selectedClusterKey: string | null;
  onSelectCluster: (clusterKey: string) => void;
  onJumpToAction: (clusterKey: string) => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  Critical: 'bg-[#ad3b23] text-white',
  High: 'bg-[#d97706] text-white',
  Medium: 'bg-[#51645b] text-white',
  Low: 'bg-[#d1ed8b] text-[#102b26]',
};

const SEVERITY_CHART_SPEC: VisualizationSpec = {
  $schema: 'https://vega.github.io/schema/vega-lite/v5.json',
  height: 250,
  mark: { type: 'bar', cornerRadiusTopLeft: 4, cornerRadiusTopRight: 4 },
  encoding: {
    x: {
      field: 'system',
      type: 'nominal',
      title: 'Impacted System',
      axis: { labelAngle: -20 },
    },
    y: {
      field: 'incidents',
      type: 'quantitative',
      title: 'Cases',
      axis: { tickMinStep: 1 },
    },
    color: {
      field: 'severity',
      type: 'nominal',
      title: 'Severity',
      scale: {
        domain: ['Critical', 'High', 'Medium', 'Low'],
        range: ['#ad3b23', '#d97706', '#51645b', '#102b26'],
      },
    },
  },
};

export const ControlRoomTab: React.FC<ControlRoomTabProps> = ({
  cases,
  clusters,
  selectedClusterKey,
  onSelectCluster,
  onJumpToAction,
}) => {
  const theme = useCssTheme();
  const [severityFilter, setSeverityFilter] = useState<'All' | SeverityLevel>(
    'All'
  );

  const filteredCases = useMemo(
    () =>
      severityFilter === 'All'
        ? cases
        : cases.filter((c) => c.severity === severityFilter),
    [cases, severityFilter]
  );

  const filteredClusters = useMemo(
    () =>
      severityFilter === 'All'
        ? clusters
        : groupClusters(filteredCases),
    [clusters, filteredCases, severityFilter]
  );

  const kpis = useMemo(() => {
    const criticalOrHigh = cases.filter(
      (c) => c.severity === 'Critical' || c.severity === 'High'
    ).length;
    const avgSentiment =
      cases.length > 0
        ? cases.reduce((sum, c) => sum + (Number(c.sentimentScore) || 0), 0) /
          cases.length
        : 0;
    const systemCount = new Set(
      cases.flatMap((c) => parseSystems(c.impactedSystems))
    ).size;

    return {
      total: cases.length,
      criticalOrHigh,
      avgSentiment,
      systemCount,
      clusterCount: clusters.length,
    };
  }, [cases, clusters.length]);

  const severityTable = useMemo(
    () => buildSeverityDataTable(filteredCases),
    [filteredCases]
  );

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-[#c9d2c6] bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#51645b]">
            Active Streamed Cases
          </div>
          <div className="mt-1 text-3xl font-semibold tracking-tight text-[#132e29]">
            {kpis.total}
          </div>
          <div className="mt-1 text-xs text-[#51645b]">
            Across {kpis.clusterCount} incident clusters
          </div>
        </div>

        <div className="rounded-xl border border-[#c9d2c6] bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#51645b]">
            Critical / High Alerts
          </div>
          <div className="mt-1 text-3xl font-semibold tracking-tight text-[#ad3b23]">
            {kpis.criticalOrHigh}
          </div>
          <div className="mt-1 text-xs text-[#51645b]">
            Requires immediate triage
          </div>
        </div>

        <div className="rounded-xl border border-[#c9d2c6] bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#51645b]">
            Avg Sentiment (gpt-6 luna)
          </div>
          <div className="mt-1 text-3xl font-semibold tracking-tight text-[#132e29]">
            {kpis.avgSentiment.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-[#51645b]">
            Scale -1.0 (urgent) to +1.0
          </div>
        </div>

        <div className="rounded-xl border border-[#c9d2c6] bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#51645b]">
            Impacted Systems
          </div>
          <div className="mt-1 text-3xl font-semibold tracking-tight text-[#102b26]">
            {kpis.systemCount}
          </div>
          <div className="mt-1 text-xs text-[#51645b]">
            Mapped across org accounts
          </div>
        </div>
      </div>

      {/* Severity Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c9d2c6] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#51645b]">
            Severity Filter:
          </span>
          {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map(
            (level) => (
              <button
                key={level}
                type="button"
                onClick={() => setSeverityFilter(level)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  severityFilter === level
                    ? 'bg-[#102b26] text-[#d1ed8b]'
                    : 'bg-[#f4f3ec] text-[#51645b] hover:bg-[#e9ece4] hover:text-[#132e29]'
                }`}
              >
                {level}
              </button>
            )
          )}
        </div>
        <span className="text-xs text-[#51645b]">
          Showing <strong>{filteredCases.length}</strong> of{' '}
          <strong>{cases.length}</strong> enriched cases
        </span>
      </div>

      {/* Control Room Graph + Severity Across Plan */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <SystemImpactGraph
            clusters={filteredClusters}
            selectedClusterKey={selectedClusterKey}
            onSelectCluster={onSelectCluster}
            onDispatchCluster={onJumpToAction}
          />
        </div>

        <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
          <div className="mb-3">
            <h3 className="text-base font-semibold tracking-tight text-[#132e29]">
              Severity Across Plan
            </h3>
            <p className="text-xs text-[#51645b]">
              Distribution of enriched Salesforce cases by impacted system
            </p>
          </div>

          {severityTable.rows.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-[#c9d2c6] text-xs text-[#51645b]">
              Waiting for enriched cases to plot severity distribution.
            </div>
          ) : (
            <VegaVisual
              spec={SEVERITY_CHART_SPEC}
              data={severityTable}
              theme={theme}
            />
          )}
        </div>
      </div>

      {/* Live Stream Feed */}
      <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-[#132e29]">
              Enriched Salesforce Case Stream
            </h3>
            <p className="text-xs text-[#51645b]">
              Every incoming case is scored for sentiment, impacted systems, and
              severity before plotting
            </p>
          </div>
        </div>

        {cases.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#c9d2c6] p-8 text-center text-sm text-[#51645b]">
            No Salesforce cases in the stream yet. Use{' '}
            <strong>Simulate Case</strong> or <strong>Ingest Live SF</strong> in
            the header to begin.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#c9d2c6] text-[#51645b]">
                  <th className="py-2.5 pr-3 font-semibold">Case</th>
                  <th className="py-2.5 pr-3 font-semibold">Account</th>
                  <th className="py-2.5 pr-3 font-semibold">Severity</th>
                  <th className="py-2.5 pr-3 font-semibold">Sentiment</th>
                  <th className="py-2.5 pr-3 font-semibold">Impacted Systems</th>
                  <th className="py-2.5 pr-3 font-semibold">Cluster</th>
                  <th className="py-2.5 font-semibold">AI Triage Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9ece4]">
                {filteredCases.map((c) => (
                  <tr
                    key={c.id}
                    className="transition hover:bg-[#f4f3ec]"
                    onClick={() => onSelectCluster(c.clusterKey)}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="py-3 pr-3 font-mono font-semibold text-[#102b26]">
                      {c.caseNumber}
                    </td>
                    <td className="py-3 pr-3 font-medium text-[#132e29]">
                      {c.accountName}
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          SEVERITY_BADGE[c.severity] ?? SEVERITY_BADGE.Medium
                        }`}
                      >
                        {c.severity}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-[#132e29]">
                      {c.sentiment} ({Number(c.sentimentScore).toFixed(2)})
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {parseSystems(c.impactedSystems).map((sys) => (
                          <span
                            key={sys}
                            className="rounded bg-[#e9ece4] px-2 py-0.5 text-[11px] font-medium text-[#102b26]"
                          >
                            {sys}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-mono text-[11px] text-[#51645b]">
                      {c.clusterKey}
                    </td>
                    <td className="py-3 text-[#51645b]">{c.aiSummary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
