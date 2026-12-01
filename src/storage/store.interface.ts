import {
  CategoryRecord,
  FeedbackRecord,
  HistoryRecord,
  RequestRecord,
  UserRecord,
} from './types';

// The injection token. Services ask for this token, never for a concrete class.
export const FIXFLOW_STORE = 'FIXFLOW_STORE';

export type EntityName = 'user' | 'category' | 'request' | 'history' | 'feedback';

// The storage contract: five tables, an id generator and a reset.
export interface FixflowStore {
  users: UserRecord[];
  categories: CategoryRecord[];
  requests: RequestRecord[];
  history: HistoryRecord[];
  feedback: FeedbackRecord[];
  nextId(entity: EntityName): number; // ids are unique per entity type
  reset(): void;
}
