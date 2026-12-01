import { Injectable } from '@nestjs/common';
import { EntityName, FixflowStore } from './store.interface';
import {
  CategoryRecord,
  FeedbackRecord,
  HistoryRecord,
  RequestRecord,
  UserRecord,
} from './types';

// Default implementation: everything lives in arrays inside the process.
@Injectable()
export class MemoryStore implements FixflowStore {
  users: UserRecord[] = [];
  categories: CategoryRecord[] = [];
  requests: RequestRecord[] = [];
  history: HistoryRecord[] = [];
  feedback: FeedbackRecord[] = [];

  private counters: Record<EntityName, number> = {
    user: 0,
    category: 0,
    request: 0,
    history: 0,
    feedback: 0,
  };

  nextId(entity: EntityName): number {
    this.counters[entity] += 1;
    return this.counters[entity];
  }

  reset(): void {
    this.users.length = 0;
    this.categories.length = 0;
    this.requests.length = 0;
    this.history.length = 0;
    this.feedback.length = 0;
    for (const key of Object.keys(this.counters) as EntityName[]) {
      this.counters[key] = 0;
    }
  }
}
