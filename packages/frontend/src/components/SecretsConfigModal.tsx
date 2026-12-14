import React from 'react';

interface SecretsConfigModalProps {
  open: boolean;
  onClose: () => void;
}

const SECRETS_LIST = [
  {
    name: 'FOUNDRY_ENDPOINT',
    purpose: 'Microsoft Foundry gpt-6 luna chat completions URL',
  },
  {
    name: 'FOUNDRY_API_KEY',
    purpose: 'Microsoft Foundry API key for sentiment & impact triage',
  },
  {
    name: 'SLACK_WEBHOOK_URL',
    purpose: 'Slack Incoming Webhook URL for cluster incident alerts',
  },
  {
    name: 'SALESFORCE_INSTANCE_URL',
    purpose: 'Salesforce My Domain URL for streaming/polling Cases',
  },
  {
    name: 'SALESFORCE_ACCESS_TOKEN',
    purpose: 'Salesforce OAuth token for Case SOQL queries',
  },
];

export const SecretsConfigModal: React.FC<SecretsConfigModalProps> = ({
  open,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-[#c9d2c6] bg-[#f4f3ec] p-6 text-[#132e29] shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded bg-[#d1ed8b] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#102b26]">
              MS Fabric vs Azure Key Vault
            </span>
            <h2 className="mt-2 text-xl font-semibold tracking-tight">
              Secrets &amp; Integration Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#c9d2c6] px-2.5 py-1 text-xs font-medium hover:bg-[#e9ece4]"
          >
            Close
          </button>
        </div>

        <p className="mt-3 text-sm text-[#51645b]">
          Secrets are declared in{' '}
          <code className="rounded bg-[#e9ece4] px-1.5 py-0.5 text-xs">
            rayfin/rayfin.yml
          </code>{' '}
          and stored encrypted in <strong>MS Fabric&apos;s Rayfin Secret Store</strong>{' '}
          (accessed server-side via{' '}
          <code className="rounded bg-[#e9ece4] px-1.5 py-0.5 text-xs">
            ctx.Secrets
          </code>
          ). You don&apos;t need a separate Azure Key Vault unless enterprise
          policy requires centralized Key Vault rotation.
        </p>

        <div className="mt-4 space-y-2">
          {SECRETS_LIST.map((s) => (
            <div
              key={s.name}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#c9d2c6] bg-white px-3.5 py-2.5 text-xs"
            >
              <div>
                <div className="font-mono font-semibold text-[#102b26]">
                  {s.name}
                </div>
                <div className="text-[#51645b]">{s.purpose}</div>
              </div>
              <code className="rounded bg-[#102b26] px-2.5 py-1 text-[11px] text-[#d1ed8b]">
                npx rayfin secret set {s.name}
              </code>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs text-[#51645b]">
          Until live secrets are provisioned, use <strong>Simulate Case</strong>{' '}
          in the top bar to test the full streaming → triage → Control Room
          graph → Slack dispatch workflow locally.
        </p>
      </div>
    </div>
  );
};
