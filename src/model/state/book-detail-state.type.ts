import type { BookDetail } from '@/model/dto/book-detail.response';

/** Detail drawer state without a book to show. */
export type PendingBookDetailState = { status: 'loading' | 'missing' | 'error' };
/** Detail drawer state with a loaded book. */
export type ReadyBookDetailState = { status: 'ready'; book: BookDetail };

/** State of the book detail drawer in the books store. */
export type BookDetailState = PendingBookDetailState | ReadyBookDetailState;

/** Creates a detail state without a book (`loading`, `missing` or `error`). */
export function createPendingBookDetailState(
  status: PendingBookDetailState['status'],
): PendingBookDetailState {
  return { status };
}

/** Creates a detail state with a loaded book. */
export function createReadyBookDetailState(
  props: Omit<ReadyBookDetailState, 'status'>,
): ReadyBookDetailState {
  return { status: 'ready', book: props.book };
}
