import React, { useMemo } from 'react';
import type { SeverityLevel } from '@rayfin-app/shared';
import type { IncidentCluster } from '../lib/incident-data';

interface SystemImpactGraphProps {
  clusters: IncidentCluster[];
  selectedClusterKey: string | null;
  onSelectCluster: (clusterKey: string) => void;
  onDispatchCluster: (clusterKey: string) => void;
}

const SEVERITY_COLOR: Record<SeverityLevel, string> = {
  Critical: '#ad3b23',
  High: '#d97706',
  Medium: '#d1ed8b',
  Low: '#6fb399',
};

export const SystemImpactGraph: React.FC<SystemImpactGraphProps> = ({
  clusters,
  selectedClusterKey,
  onSelectCluster,
  onDispatchCluster,
}) => {
  const graph = useMemo(() => {
    const accounts = Array.from(
      new Set(clusters.flatMap((c) => c.accounts))
    ).slice(0, 6);
    const systems = Array.from(
      new Set(clusters.flatMap((c) => c.impactedSystems))
    ).slice(0, 6);
    const visibleClusters = clusters.slice(0, 6);

    const width = 820;
    const height = Math.max(
      320,
      Math.max(accounts.length, systems.length, visibleClusters.length) * 62 + 44
    );

    const yPos = (index: number, total: number) => {
      if (total <= 1) return height / 2;
      const top = 46;
      const bottom = height - 36;
      return top + (index * (bottom - top)) / (total - 1);
    };

    const accountNodes = accounts.map((name, i) => ({
      id: name,
      label: name,
      x: 110,
      y: yPos(i, accounts.length),
    }));

    const systemNodes = systems.map((name, i) => ({
      id: name,
      label: name,
      x: 410,
      y: yPos(i, systems.length),
    }));

    const clusterNodes = visibleClusters.map((c, i) => ({
      ...c,
      x: 690,
      y: yPos(i, visibleClusters.length),
    }));

    const leftEdges: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      active: boolean;
    }> = [];

    const rightEdges: Array<{
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color: string;
      active: boolean;
    }> = [];

    for (const cNode of clusterNodes) {
      const color = SEVERITY_COLOR[cNode.maxSeverity];
      const active =
        !selectedClusterKey || selectedClusterKey === cNode.clusterKey;

      for (const sysName of cNode.impactedSystems) {
        const sNode = systemNodes.find((s) => s.id === sysName);
        if (!sNode) continue;
        rightEdges.push({
          key: `s-${sNode.id}-c-${cNode.clusterKey}`,
          x1: sNode.x + 76,
          y1: sNode.y,
          x2: cNode.x - 92,
          y2: cNode.y,
          color,
          active,
        });

        for (const accName of cNode.accounts) {
          const aNode = accountNodes.find((a) => a.id === accName);
          if (!aNode) continue;
          leftEdges.push({
            key: `a-${aNode.id}-s-${sNode.id}-${cNode.clusterKey}`,
            x1: aNode.x + 84,
            y1: aNode.y,
            x2: sNode.x - 76,
            y2: sNode.y,
            color,
            active,
          });
        }
      }
    }

    return {
      width,
      height,
      accountNodes,
      systemNodes,
      clusterNodes,
      leftEdges,
      rightEdges,
    };
  }, [clusters, selectedClusterKey]);

  const selectedCluster = clusters.find(
    (c) => c.clusterKey === selectedClusterKey
  );

  return (
    <div
      className="rounded-xl border border-[#24443c] p-5 text-[#f4f3ec] shadow-sm"
      style={{ backgroundColor: 'var(--vidsat-hero)' }}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#d1ed8b]" />
            <h3 className="text-base font-semibold tracking-tight text-[#f4f3ec]">
              Organization &amp; System Impact Graph
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#b8c9bf]">
            Live topology mapping Salesforce accounts → impacted systems → incident clusters
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#c6d6cb]">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ad3b23]" /> Critical
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d97706]" /> High
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d1ed8b]" /> Medium
          </span>
        </div>
      </div>

      {clusters.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-[#2b4d44] text-sm text-[#9cb3a7]">
          No cases ingested yet. Click &ldquo;Simulate Case&rdquo; or &ldquo;Ingest Live SF&rdquo; to plot the impact graph.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${graph.width} ${graph.height}`}
            className="h-auto w-full min-w-[660px]"
            role="img"
            aria-label="Organization and system impact graph"
          >
            <text x="110" y="20" textAnchor="middle" fill="#8ea79b" fontSize="11" fontWeight="600">
              ORGANIZATION ACCOUNTS
            </text>
            <text x="410" y="20" textAnchor="middle" fill="#8ea79b" fontSize="11" fontWeight="600">
              IMPACTED SYSTEMS
            </text>
            <text x="690" y="20" textAnchor="middle" fill="#8ea79b" fontSize="11" fontWeight="600">
              INCIDENT CLUSTERS
            </text>

            {graph.leftEdges.map((edge) => {
              const mx = (edge.x1 + edge.x2) / 2;
              return (
                <path
                  key={edge.key}
                  d={`M ${edge.x1} ${edge.y1} C ${mx} ${edge.y1}, ${mx} ${edge.y2}, ${edge.x2} ${edge.y2}`}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={edge.active ? 2 : 1}
                  strokeOpacity={edge.active ? 0.65 : 0.16}
                />
              );
            })}

            {graph.rightEdges.map((edge) => {
              const mx = (edge.x1 + edge.x2) / 2;
              return (
                <path
                  key={edge.key}
                  d={`M ${edge.x1} ${edge.y1} C ${mx} ${edge.y1}, ${mx} ${edge.y2}, ${edge.x2} ${edge.y2}`}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={edge.active ? 2.4 : 1}
                  strokeOpacity={edge.active ? 0.85 : 0.2}
                />
              );
            })}

            {graph.accountNodes.map((node) => (
              <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                <rect
                  x="-84"
                  y="-17"
                  width="168"
                  height="34"
                  rx="7"
                  fill="#102b26"
                  stroke="#2e5449"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#f4f3ec"
                  fontSize="11.5"
                  fontWeight="500"
                >
                  {node.label.length > 21
                    ? `${node.label.slice(0, 19)}…`
                    : node.label}
                </text>
              </g>
            ))}

            {graph.systemNodes.map((node) => (
              <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
                <rect
                  x="-76"
                  y="-18"
                  width="152"
                  height="36"
                  rx="8"
                  fill="#153730"
                  stroke="#d1ed8b"
                  strokeOpacity="0.45"
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#d1ed8b"
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label.length > 18
                    ? `${node.label.slice(0, 16)}…`
                    : node.label}
                </text>
              </g>
            ))}

            {graph.clusterNodes.map((node) => {
              const color = SEVERITY_COLOR[node.maxSeverity];
              const isSelected = selectedClusterKey === node.clusterKey;
              return (
                <g
                  key={node.clusterKey}
                  transform={`translate(${node.x}, ${node.y})`}
                  onClick={() => onSelectCluster(node.clusterKey)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x="-92"
                    y="-21"
                    width="184"
                    height="42"
                    rx="8"
                    fill={isSelected ? '#1a3f37' : '#102b26'}
                    stroke={color}
                    strokeWidth={isSelected ? 2.5 : 1.5}
                  />
                  <circle cx="-75" cy="0" r="5" fill={color} />
                  <text
                    x="-62"
                    y="-4"
                    fill="#f4f3ec"
                    fontSize="11.5"
                    fontWeight="600"
                  >
                    {node.clusterKey.length > 17
                      ? `${node.clusterKey.slice(0, 15)}…`
                      : node.clusterKey}
                  </text>
                  <text x="-62" y="11" fill="#b8c9bf" fontSize="10">
                    {node.maxSeverity} · {node.cases.length}{' '}
                    {node.cases.length === 1 ? 'case' : 'cases'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {selectedCluster && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2b4d44] bg-[#102b26] px-4 py-2.5 text-xs">
          <div>
            <span className="font-semibold text-[#d1ed8b]">
              {selectedCluster.clusterKey}
            </span>{' '}
            <span className="text-[#c6d6cb]">
              — {selectedCluster.aiSummary}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onDispatchCluster(selectedCluster.clusterKey)}
            className="rounded-md bg-[#d1ed8b] px-3 py-1.5 text-xs font-semibold text-[#102b26] transition hover:brightness-95"
          >
            Take Action / Notify Slack →
          </button>
        </div>
      )}
    </div>
  );
};
