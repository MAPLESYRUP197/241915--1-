import { ArgumentMetadata, Injectable, ValidationPipe } from '@nestjs/common';
import { trace } from './trace';

// The global ValidationPipe with the three required options.
// The only addition is a trace line for the lifecycle evidence.
@Injectable()
export class AppValidationPipe extends ValidationPipe {
  constructor() {
    super({ transform: true, whitelist: true, forbidNonWhitelisted: true });
  }

  async transform(value: any, metadata: ArgumentMetadata) {
    trace(`Pipe: ValidationPipe (${metadata.type})`);
    return super.transform(value, metadata);
  }
}
