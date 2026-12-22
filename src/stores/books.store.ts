import { defineStore } from 'pinia';
import { inject, ref } from 'vue';

import { anonymousApiKey } from '@/api/api';
import { createBooksAdminService, createBooksService } from '@/api/services/books.service';
import { createCapabilitiesService } from '@/api/services/capabilities.service';
import { createLatestRequest } from '@/helpers/latest-request.helper';
import type { BooksQuery } from '@/model/dto/book-list.request';
import type { BookList } from '@/model/dto/book-list.response';
import type { Capabilities } from '@/model/dto/capabilities.response';
import type { BookWriteRequest } from '@/model/dto/book-write.request';
import {
  createPendingBookDetailState,
  createReadyBookDetailState,
  type BookDetailState,
} from '@/model/state/book-detail-state.type';
import { useAuthStore } from '@/stores/auth.store';
import { BookDetailStatus } from '@/enums/book-detail-status.enum';
import { RequestStatus } from '@/enums/request-status.enum';

/** Book catalogue state: list, detail, capabilities and the admin write actions. */
export const useBooksStore = defineStore('books', () => {
  const api = inject(anonymousApiKey);
  if (!api) {
    throw new Error('Missing anonymous API');
  }

  const booksService = createBooksService(api);
  const capabilitiesService = createCapabilitiesService(api);

  const auth = useAuthStore();
  const capabilities = ref<Capabilities | null>(null);
  const capabilitiesFailed = ref(false);
  const catalog = ref<BookList | null>(null);
  const catalogLoading = ref(false);
  const catalogFailed = ref(false);
  const detail = ref<BookDetailState | null>(null);
  const capabilitiesRequest = createLatestRequest();
  const catalogRequest = createLatestRequest();
  const detailRequest = createLatestRequest();

  const loadCapabilitiesAsync = async () => {
    capabilities.value = null;
    capabilitiesFailed.value = false;
    const outcome = await capabilitiesRequest.runAsync((signal) =>
      capabilitiesService.getCapabilitiesAsync({ signal }),
    );
    if (outcome.status === RequestStatus.Done) {
      capabilities.value = outcome.value;
    }

    if (outcome.status === RequestStatus.Failed) {
      capabilitiesFailed.value = true;
    }
  };

  const cancelCapabilitiesRequest = capabilitiesRequest.cancel;

  function cancelCatalogRequest() {
    catalogRequest.cancel();
    catalogLoading.value = false;
  }

  const loadCatalogAsync = async (query: BooksQuery) => {
    catalog.value = null;
    catalogLoading.value = true;
    catalogFailed.value = false;
    const outcome = await catalogRequest.runAsync((signal) =>
      booksService.getBooksAsync(query, { signal }),
    );
    if (outcome.status === RequestStatus.Superseded) {
      return;
    }

    catalogLoading.value = false;
    if (outcome.status === RequestStatus.Done) {
      catalog.value = outcome.value;
    } else {
      catalogFailed.value = true;
    }
  };

  const loadPrintBooksAsync = (query: BooksQuery, signal: AbortSignal) =>
    booksService.getBooksForPrintAsync(query, { signal });

  const cancelDetailRequest = detailRequest.cancel;

  function clearDetail() {
    detailRequest.cancel();
    detail.value = null;
  }

  const loadDetailAsync = async (id: string) => {
    detail.value = createPendingBookDetailState(BookDetailStatus.Loading);
    const outcome = await detailRequest.runAsync((signal) =>
      booksService.getBookAsync(id, { signal }),
    );
    if (outcome.status === RequestStatus.Superseded) {
      return;
    }

    if (outcome.status === RequestStatus.Failed) {
      detail.value = createPendingBookDetailState(BookDetailStatus.Error);
    } else if (outcome.value) {
      detail.value = createReadyBookDetailState({ book: outcome.value });
    } else {
      detail.value = createPendingBookDetailState(BookDetailStatus.Missing);
    }
  };

  // Writes go through the auth store so a rejected token gets one safe refresh and repeat.
  const runAdminAsync = <Result>(
    operation: (adminService: ReturnType<typeof createBooksAdminService>) => Promise<Result>,
  ) =>
    auth.runAuthenticatedAsync((authenticatedApi) =>
      operation(createBooksAdminService(authenticatedApi)),
    );

  const createBookAsync = (book: BookWriteRequest) =>
    runAdminAsync((adminService) => adminService.createBookAsync(book));

  const updateBookAsync = async (id: string, book: BookWriteRequest) => {
    const updated = await runAdminAsync((adminService) => adminService.updateBookAsync(id, book));
    if (detail.value?.status === BookDetailStatus.Ready && detail.value.book.id === id) {
      detail.value = createReadyBookDetailState({ book: updated });
    }

    return updated;
  };

  const deleteBookAsync = (id: string) =>
    runAdminAsync((adminService) => adminService.deleteBookAsync(id));

  const importBooksAsync = (file: Blob) =>
    runAdminAsync((adminService) => adminService.importBooksAsync(file));

  const exportBooksAsync = (query: BooksQuery) =>
    runAdminAsync((adminService) => adminService.exportBooksAsync(query));

  return {
    exportBooksAsync,
    createBookAsync,
    updateBookAsync,
    deleteBookAsync,
    importBooksAsync,
    capabilities,
    capabilitiesFailed,
    loadCapabilitiesAsync,
    cancelCapabilitiesRequest,
    catalog,
    catalogLoading,
    catalogFailed,
    loadCatalogAsync,
    loadPrintBooksAsync,
    cancelCatalogRequest,
    detail,
    loadDetailAsync,
    cancelDetailRequest,
    clearDetail,
  };
});
