import { Transform } from 'class-transformer';

// Trims human-readable text before it is validated (never used on passwords).
export const Trim = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

// True when an update body has no fields at all.
export const isEmptyUpdate = (dto: object) =>
  Object.values(dto).every((value) => value === undefined);
