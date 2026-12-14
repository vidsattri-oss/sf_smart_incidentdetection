import {
  boolean,
  date,
  decimal,
  entity,
  role,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@role('authenticated', '*', {
  policy: (claims, row) => claims.sub.eq(row.owner_id),
})
export class CaseIncident {
  @uuid() id!: string;
  @text({ min: 1, max: 64 }) caseNumber!: string;
  @text({ min: 1, max: 240 }) subject!: string;
  @text({ max: 2000 }) description!: string;
  @text({ min: 1, max: 160 }) accountName!: string;
  @text({ max: 64 }) origin!: string;
  @text({ max: 64 }) status!: string;
  @text({ max: 32 }) sentiment!: string;
  @decimal() sentimentScore!: number;
  @text({ max: 16 }) severity!: string;
  @text({ max: 500 }) impactedSystems!: string;
  @text({ max: 120 }) clusterKey!: string;
  @text({ max: 1000 }) aiSummary!: string;
  @boolean({ default: false }) notifiedSlack!: boolean;
  @date() createdAt!: Date;
  @text({ max: 200 }) owner_id!: string;
}
