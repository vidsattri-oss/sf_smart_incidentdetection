/**
 * Function schema types for RayfinClient.
 *
 * AUTO-GENERATED — do not edit manually.
 * Re-generated automatically when function source files change.
 *
 * If this file is not updating automatically, run:
 *   rayfin dev functions apply
 *
 * The schema is a closed object type: only the function names listed
 * below are accepted by RayfinClient.functions.<name>.invoke(...).
 * Adding, renaming, or changing the signature of a udf.func() call
 * regenerates this file and surfaces type errors at every consumer.
 *
 * IMPORTANT: This file must NOT import any Node.js packages — it is
 * resolved by the frontend app's TypeScript compiler.
 */

export type AppFunctionsSchema = {
  analyzeSalesforceCase: {
    input: { caseNumber: string; subject: string; description: string; accountName: string; origin: string };
    output: { ok: boolean; source: 'foundry-gpt-6-luna' | 'unconfigured'; sentiment: 'Urgent' | 'Frustrated' | 'Negative' | 'Neutral' | 'Positive'; sentimentScore: number; severity: 'Critical' | 'High' | 'Medium' | 'Low'; impactedSystems: string[]; clusterKey: string; aiSummary: string; error?: undefined | string };
  };
  fetchSalesforceCases: {
    input: { sinceIso: string; limit: number };
    output: { ok: boolean; cases: { caseNumber: string; subject: string; description: string; accountName: string; origin: string; status: string; createdAt: string }[]; error?: undefined | string };
  };
  sendSlackClusterAlert: {
    input: { clusterKey: string; severity: string; channel: string; impactedSystems: string[]; caseCount: number; summary: string; customNote: string };
    output: { ok: boolean; deliveryStatus: 'Sent' | 'Failed'; timestamp: string; error?: undefined | string };
  };
};
