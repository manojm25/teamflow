import { isValidObjectId } from 'mongoose';
import { NotFound } from './errors.js';

/** A malformed id can never match a document, so treat it as "not found". */
export function assertObjectId(id: string | undefined, what: string): string {
  if (!id || !isValidObjectId(id)) throw NotFound(what);
  return id;
}
