import { HttpErrorResponse } from '@angular/common/http';

/** The server has no such thing: it was deleted, or it is not theirs to see any more. */
export function isGone(err: unknown): boolean {
  return err instanceof HttpErrorResponse && err.status === 404;
}
