import React from 'react';

interface HomeFlowPageProps {
  caseCount: number;
  criticalOrHighCount: number;
  clusterCount: number;
  notificationCount: number;
  isStreaming: boolean;
  onEnterDashboard: () => void;
  onEnterActions: () => void;
}

export const HomeFlowPage: React.FC<HomeFlowPageProps> = ({
  caseCount,
  criticalOrHighCount,
  clusterCount,
  notificationCount,
  isStreaming,
  onEnterDashboard,
  onEnterActions,
}) => {
  return (
    <div className="space-y-6">
      {/* Hero + Animated River Flow Canvas */}
      <section
        className="relative overflow-hidden rounded-2xl border border-[#24443c] p-6 text-[#f4f3ec] shadow-lg sm:p-8"
        style={{ backgroundColor: 'var(--vidsat-hero)' }}
      >
        <style>{`
          @keyframes riverFlow {
            0% { stroke-dashoffset: 160; }
            100% { stroke-dashoffset: 0; }
          }
          @keyframes pulseNode {
            0%, 100% { opacity: 0.95; transform: scale(1); }
            50% { opacity: 0.6; transform: scale(1.06); }
          }
          .river-stream {
            stroke-dasharray: 12 10;
            animation: riverFlow 2.8s linear infinite;
          }
          .river-stream-fast {
            stroke-dasharray: 10 8;
            animation: riverFlow 1.8s linear infinite;
          }
          .river-pulse {
            transform-box: fill-box;
            transform-origin: center;
            animation: pulseNode 2.6s ease-in-out infinite;
          }
        `}</style>

        <div className="relative z-10 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2e5449] bg-[#102b26] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#d1ed8b]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isStreaming ? 'bg-[#d1ed8b]' : 'bg-[#6fb399]'
                }`}
              />
              Live Incident Intelligence Pipeline
            </div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#f4f3ec] sm:text-4xl">
              From Salesforce Case Stream to Control Room &amp; Slack Action
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[#c6d6cb]">
              Watch open Salesforce Cases flow continuously through{' '}
              <strong className="text-[#d1ed8b]">
                Microsoft Foundry gpt-6-luna
              </strong>{' '}
              for sentiment, severity, and system-impact clustering—then inspect
              live topology and dispatch cluster alerts to Slack.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onEnterDashboard}
              className="rounded-lg bg-[#d1ed8b] px-5 py-2.5 text-sm font-bold text-[#102b26] shadow-sm transition hover:brightness-95"
            >
              Open Control Room Dashboard →
            </button>
            <button
              type="button"
              onClick={onEnterActions}
              className="rounded-lg border border-[#d1ed8b]/40 bg-[#102b26] px-4 py-2.5 text-sm font-semibold text-[#f4f3ec] transition hover:border-[#d1ed8b]"
            >
              Action &amp; Slack ({clusterCount})
            </button>
          </div>
        </div>

        {/* Animated Adaptive River SVG */}
        <div className="mt-7 overflow-x-auto rounded-xl border border-[#24443c] bg-[#061c17]/90 p-3">
          <svg
            viewBox="0 0 1040 290"
            className="h-auto w-full min-w-[760px]"
            role="img"
            aria-label="Animated river flow from Salesforce Cases through Foundry gpt-6-luna to Control Room and Slack"
          >
            <defs>
              <linearGradient id="riverGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4fa88a" />
                <stop offset="45%" stopColor="#d1ed8b" />
                <stop offset="78%" stopColor="#d97706" />
                <stop offset="100%" stopColor="#ad3b23" />
              </linearGradient>
              <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Wide Riverbed Background Paths */}
            <path
              d="M 90 75 C 210 75, 230 145, 340 145 C 470 145, 510 145, 620 145 C 740 145, 790 85, 920 85"
              fill="none"
              stroke="#143a31"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M 90 215 C 210 215, 230 145, 340 145"
              fill="none"
              stroke="#143a31"
              strokeWidth="20"
              strokeLinecap="round"
            />
            <path
              d="M 620 145 C 740 145, 790 205, 920 205"
              fill="none"
              stroke="#143a31"
              strokeWidth="20"
              strokeLinecap="round"
            />

            {/* Animated Flowing River Streams */}
            <path
              d="M 90 75 C 210 75, 230 145, 340 145 C 470 145, 510 145, 620 145 C 740 145, 790 85, 920 85"
              fill="none"
              stroke="url(#riverGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
              filter="url(#softGlow)"
              className="river-stream"
            />
            <path
              d="M 90 215 C 210 215, 230 145, 340 145"
              fill="none"
              stroke="#d1ed8b"
              strokeWidth="3.5"
              strokeOpacity="0.8"
              strokeLinecap="round"
              className="river-stream-fast"
            />
            <path
              d="M 620 145 C 740 145, 790 205, 920 205"
              fill="none"
              stroke="#ad3b23"
              strokeWidth="3.5"
              strokeOpacity="0.9"
              strokeLinecap="round"
              className="river-stream-fast"
            />

            {/* Stage 1: Salesforce Open Cases */}
            <g transform="translate(115, 75)">
              <rect
                x="-95"
                y="-34"
                width="190"
                height="68"
                rx="12"
                fill="#102b26"
                stroke="#4fa88a"
                strokeWidth="1.8"
              />
              <text x="0" y="-10" textAnchor="middle" fill="#d1ed8b" fontSize="11" fontWeight="700">
                1. SALESFORCE STREAM
              </text>
              <text x="0" y="9" textAnchor="middle" fill="#f4f3ec" fontSize="12.5" fontWeight="600">
                Open Cases (IsClosed=false)
              </text>
              <text x="0" y="25" textAnchor="middle" fill="#9cb3a7" fontSize="10.5">
                {caseCount} active ingested
              </text>
            </g>

            {/* Tributary: Incremental Watermark */}
            <g transform="translate(115, 215)">
              <rect
                x="-95"
                y="-28"
                width="190"
                height="56"
                rx="12"
                fill="#102b26"
                stroke="#2e5449"
                strokeWidth="1.5"
              />
              <text x="0" y="-5" textAnchor="middle" fill="#d1ed8b" fontSize="10.5" fontWeight="700">
                DEDUPLICATION LOCK
              </text>
              <text x="0" y="13" textAnchor="middle" fill="#c6d6cb" fontSize="11">
                sinceIso + CaseNumber Guard
              </text>
            </g>

            {/* Stage 2: Foundry gpt-6-luna */}
            <g transform="translate(385, 145)">
              <rect
                x="-102"
                y="-40"
                width="204"
                height="80"
                rx="14"
                fill="#13362f"
                stroke="#d1ed8b"
                strokeWidth="2"
                className="river-pulse"
              />
              <text x="0" y="-15" textAnchor="middle" fill="#d1ed8b" fontSize="11" fontWeight="700">
                2. FOUNDRY GPT-6-LUNA
              </text>
              <text x="0" y="4" textAnchor="middle" fill="#f4f3ec" fontSize="12.5" fontWeight="600">
                Sentiment · Systems · Severity
              </text>
              <text x="0" y="22" textAnchor="middle" fill="#b8c9bf" fontSize="10.5">
                Auto-retry &amp; clusterKey grouping
              </text>
            </g>

            {/* Stage 3: Fabric Control Room */}
            <g
              transform="translate(650, 145)"
              onClick={onEnterDashboard}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x="-102"
                y="-40"
                width="204"
                height="80"
                rx="14"
                fill="#102b26"
                stroke="#d1ed8b"
                strokeWidth="2"
              />
              <text x="0" y="-15" textAnchor="middle" fill="#d1ed8b" fontSize="11" fontWeight="700">
                3. FABRIC CONTROL ROOM
              </text>
              <text x="0" y="4" textAnchor="middle" fill="#f4f3ec" fontSize="12.5" fontWeight="600">
                Impact Graph &amp; Severity Plan
              </text>
              <text x="0" y="22" textAnchor="middle" fill="#d1ed8b" fontSize="10.5">
                {criticalOrHighCount} Critical/High · {clusterCount} clusters →
              </text>
            </g>

            {/* Stage 4A: Critical Slack Alerts */}
            <g
              transform="translate(915, 85)"
              onClick={onEnterActions}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x="-95"
                y="-30"
                width="190"
                height="60"
                rx="12"
                fill="#102b26"
                stroke="#d97706"
                strokeWidth="1.8"
              />
              <text x="0" y="-7" textAnchor="middle" fill="#f4f3ec" fontSize="12" fontWeight="600">
                4. Slack Dispatch
              </text>
              <text x="0" y="12" textAnchor="middle" fill="#d1ed8b" fontSize="10.5">
                {notificationCount} notices sent →
              </text>
            </g>

            {/* Stage 4B: Critical Escalation */}
            <g
              transform="translate(915, 205)"
              onClick={onEnterActions}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x="-95"
                y="-30"
                width="190"
                height="60"
                rx="12"
                fill="#2a1512"
                stroke="#ad3b23"
                strokeWidth="1.8"
              />
              <text x="0" y="-7" textAnchor="middle" fill="#f4f3ec" fontSize="12" fontWeight="600">
                #inc-critical-ops
              </text>
              <text x="0" y="12" textAnchor="middle" fill="#f6b3a5" fontSize="10.5">
                Severity-routed escalation
              </text>
            </g>
          </svg>
        </div>
      </section>

      {/* 3-Step Flow Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
          <span className="inline-block rounded bg-[#e9ece4] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#102b26]">
            Step 1 · Stream
          </span>
          <h3 className="mt-2 text-base font-semibold text-[#132e29]">
            Salesforce Open Cases
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#51645b]">
            Streams only new open cases (`IsClosed = false`) from Salesforce
            without duplicating or reprocessing existing records.
          </p>
        </div>

        <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
          <span className="inline-block rounded bg-[#d1ed8b] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#102b26]">
            Step 2 · Enrich
          </span>
          <h3 className="mt-2 text-base font-semibold text-[#132e29]">
            Foundry gpt-6-luna Triage
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#51645b]">
            Scores customer sentiment, detects impacted systems, assigns
            severity, and clusters related incidents before plotting.
          </p>
        </div>

        <div className="rounded-xl border border-[#c9d2c6] bg-white p-5">
          <span className="inline-block rounded bg-[#ad3b23] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
            Step 3 · Act
          </span>
          <h3 className="mt-2 text-base font-semibold text-[#132e29]">
            Control Room &amp; Slack
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#51645b]">
            Inspect organization &amp; system impact graphs, then dispatch
            severity-routed alerts to Slack channels per cluster.
          </p>
        </div>
      </div>
    </div>
  );
};
