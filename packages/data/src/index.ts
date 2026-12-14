import { CaseIncident } from './CaseIncident.js';
import { SlackNotification } from './SlackNotification.js';
import type { UniversalAppSchema } from '@rayfin-app/shared';

export type { UniversalAppSchema };
export { CaseIncident, SlackNotification };

export const schema = [CaseIncident, SlackNotification];
