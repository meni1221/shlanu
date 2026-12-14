import { Matches, type ValidationOptions } from 'class-validator';

/**
 * A record id, as Prisma's `cuid()` writes it.
 *
 * The ids used to be Mongo `ObjectId`s, and every DTO that accepted one
 * validated the 24-hex format. Postgres ids are cuids — 25 characters, starting
 * with `c` — so a caller that sends something else is refused at the edge
 * instead of reaching a foreign-key error in the database.
 *
 * The shape is deliberately loose: this rejects "not-an-id", not an id from a
 * newer generator. Whether the record *exists* is still the service's question.
 */
export const RECORD_ID_PATTERN = /^c[a-z0-9]{20,40}$/;

export const IsRecordId = (validationOptions?: ValidationOptions) =>
  Matches(RECORD_ID_PATTERN, {
    message: 'מזהה לא תקין',
    ...validationOptions,
  });
