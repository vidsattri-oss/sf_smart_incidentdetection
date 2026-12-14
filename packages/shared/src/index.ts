export type SeverityLevel = 'Critical' | 'High' | 'Medium' | 'Low';
export type SentimentLabel =
  | 'Urgent'
  | 'Frustrated'
  | 'Negative'
  | 'Neutral'
  | 'Positive';

export interface CaseIncidentRecord {
  id: string;
  caseNumber: string;
  subject: string;
  description: string;
  accountName: string;
  origin: string;
  status: string;
  sentiment: string;
  sentimentScore: number;
  severity: string;
  impactedSystems: string;
  clusterKey: string;
  aiSummary: string;
  notifiedSlack: boolean;
  createdAt: Date;
  owner_id: string;
}

export interface SlackNotificationRecord {
  id: string;
  clusterKey: string;
  severity: string;
  channel: string;
  message: string;
  deliveryStatus: string;
  sentAt: Date;
  owner_id: string;
}

export type UniversalAppSchema = {
  CaseIncident: CaseIncidentRecord;
  SlackNotification: SlackNotificationRecord;
};

export interface AnalyzeCaseInput {
  caseNumber: string;
  subject: string;
  description: string;
  accountName: string;
  origin: string;
}

export interface AnalyzeCaseResult {
  ok: boolean;
  source: 'foundry-gpt-6-luna' | 'unconfigured';
  sentiment: SentimentLabel;
  sentimentScore: number;
  severity: SeverityLevel;
  impactedSystems: string[];
  clusterKey: string;
  aiSummary: string;
  error?: string;
}

export interface FetchSalesforceInput {
  sinceIso?: string;
  limit?: number;
}

export interface SalesforceRawCase {
  caseNumber: string;
  subject: string;
  description: string;
  accountName: string;
  origin: string;
  status: string;
  createdAt: string;
}

export interface FetchSalesforceResult {
  ok: boolean;
  cases: SalesforceRawCase[];
  error?: string;
}

export interface SendSlackAlertInput {
  clusterKey: string;
  severity: SeverityLevel;
  channel: string;
  impactedSystems: string[];
  caseCount: number;
  summary: string;
  customNote?: string;
}

export interface SendSlackAlertResult {
  ok: boolean;
  deliveryStatus: 'Sent' | 'Failed';
  timestamp: string;
  error?: string;
}
