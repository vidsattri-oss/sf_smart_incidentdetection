import { date, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', '*', {
  policy: (claims, row) => claims.sub.eq(row.owner_id),
})
export class SlackNotification {
  @uuid() id!: string;
  @text({ min: 1, max: 120 }) clusterKey!: string;
  @text({ min: 1, max: 16 }) severity!: string;
  @text({ min: 1, max: 120 }) channel!: string;
  @text({ min: 1, max: 2000 }) message!: string;
  @text({ min: 1, max: 32 }) deliveryStatus!: string;
  @date() sentAt!: Date;
  @text({ max: 200 }) owner_id!: string;
}
