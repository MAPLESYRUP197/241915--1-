import { Module } from '@nestjs/common';
import { MemoryStore } from './memory.store';
import { FIXFLOW_STORE } from './store.interface';

@Module({
  providers: [{ provide: FIXFLOW_STORE, useClass: MemoryStore }],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
