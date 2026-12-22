import { flushPromises, mount } from '@vue/test-utils';
import { AxiosError } from 'axios';
import { createPinia } from 'pinia';
import PrimeVue from 'primevue/config';
import ToastService from 'primevue/toastservice';
import Tooltip from 'primevue/tooltip';
import { nextTick, type Component } from 'vue';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnonymousApi, anonymousApiKey } from '@/api/api';
import { ApiError } from '@/api/api-error.class';
import BookForm from '@/components/BookForm.vue';
import BookImportDialog from '@/components/BookImportDialog.vue';
import BookListExport from '@/components/BookListExport.vue';
import { clearAccessToken, saveAccessToken } from '@/helpers/access-token.helper';
import { i18n, primeVueLocale } from '@/i18n/app.i18n';
import type { BookWriteRequest } from '@/model/dto/book-write.request';
import { useAuthStore } from '@/stores/auth.store';
import { useBooksStore } from '@/stores/books.store';
import { mockAxiosAdapter } from './axios-adapter.helper';

const request = mockAxiosAdapter();
const t = i18n.global.t;
const user = {
  id: '01936abc-7def-7000-8000-123456789abc',
  username: 'admin',
  givenNames: 'Jan',
  familyName: 'Novák',
};
const problem = (status: number, code: string, errors?: Record<string, string[]>) => ({
  status,
  data: { type: 'about:blank', title: 'Error', status, code, errors },
});

function mountWith(component: Component, props: Record<string, unknown> = {}) {
  const pinia = createPinia();
  const wrapper = mount(component, {
    attachTo: document.body,
    // `mountWith` serves several components, so their prop types cannot be named here.
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- generic test mount
    props: props as never,
    global: {
      plugins: [pinia, i18n, [PrimeVue, { locale: primeVueLocale }], ToastService],
      directives: { tooltip: Tooltip },
      provide: { [anonymousApiKey]: new AnonymousApi('http://localhost:8080') },
      stubs: { teleport: true },
    },
  });

  return { wrapper, pinia };
}

async function fillValidBook(wrapper: ReturnType<typeof mountWith>['wrapper']) {
  const inputs = wrapper.findAll('input');
  await inputs[0]!.setValue('Duna');
  await inputs[2]!.setValue('Herbert');
  const year = wrapper.get('.p-inputnumber input');
  await year.setValue('1965');
  await year.trigger('blur');
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAccessToken();
  document.body.replaceChildren();
});

describe('BookForm', () => {
  it('blocks invalid input locally and a second submit while saving', async () => {
    const calls: BookWriteRequest[] = [];
    let finish: () => void = () => undefined;
    const save = (book: BookWriteRequest) => {
      calls.push(book);

      return new Promise<void>((resolve) => (finish = resolve));
    };

    const { wrapper } = mountWith(BookForm, { submitLabel: 'Uložit', save });
    await nextTick();
    await wrapper.get('form').trigger('submit');
    expect(calls).toHaveLength(0);
    expect(wrapper.findAll('[role="alert"]').length).toBeGreaterThanOrEqual(3);

    await fillValidBook(wrapper);
    await wrapper.get('form').trigger('submit');
    await wrapper.get('form').trigger('submit');
    expect(calls).toEqual([
      {
        title: 'Duna',
        author: { givenNames: '', familyName: 'Herbert' },
        publicationYear: 1965,
        annotation: null,
        rating: null,
      },
    ]);
    finish();
    await flushPromises();
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });

  it.each([
    ['duplicate', problem(409, 'DUPLICATE_BOOK'), 'bookForm.errors.duplicate'],
    [
      'field error',
      problem(422, 'VALIDATION_FAILED', { 'author.familyName': ['TOO_LONG'] }),
      'bookForm.errors.familyName',
    ],
  ])('shows a server %s next to the field and keeps the input', async (_, response, key) => {
    const { wrapper, pinia } = mountWith(BookForm, {
      submitLabel: 'Uložit',
      save: (book: BookWriteRequest) => useBooksStore(pinia).createBookAsync(book),
    });
    saveAccessToken('a'.repeat(64), 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    await useAuthStore(pinia).initializeAsync();
    await fillValidBook(wrapper);
    request.mockResolvedValueOnce(response);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain(t(key));
    expect(wrapper.findAll('input')[0]!.element.value).toBe('Duna');
    expect(wrapper.emitted('saved')).toBeUndefined();
  });

  it('warns that a timed-out save may have succeeded and does not repeat it', async () => {
    let attempts = 0;
    const { wrapper } = mountWith(BookForm, {
      submitLabel: 'Uložit',
      save: () => {
        attempts++;

        return Promise.reject(new ApiError('timeout'));
      },
    });
    await fillValidBook(wrapper);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(attempts).toBe(1);
    expect(wrapper.get('.form-error').text()).toBe(t('bookForm.outcomeUnknown'));
  });
});

describe('BookImportDialog', () => {
  async function selectFile(wrapper: ReturnType<typeof mountWith>['wrapper'], content: string) {
    const input = wrapper.get<HTMLInputElement>('input[type="file"]');
    const file = new File([content], 'books.json', { type: 'application/json' });
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
    await input.trigger('change');
    await flushPromises();
  }

  function mountDialog() {
    const mounted = mountWith(BookImportDialog);
    useBooksStore(mounted.pinia).capabilities = {
      import: { maxFileSizeBytes: 1024, maxItems: 2 },
      export: { enabled: false },
    };

    return mounted;
  }

  it.each([
    ['', 'bookImport.errors.empty'],
    ['{', 'bookImport.errors.invalidJson'],
    ['[]', 'bookImport.errors.invalidEnvelope'],
    ['{"schemaVersion":2,"books":[]}', 'bookImport.errors.unsupportedVersion'],
    ['{"schemaVersion":1,"books":[{},{},{}]}', 'bookImport.errors.tooManyItems'],
    [`{"schemaVersion":1,"books":[],"x":"${'a'.repeat(1100)}"}`, 'bookImport.errors.tooLarge'],
  ])('rejects %j locally without uploading', async (content, key) => {
    const { wrapper } = mountDialog();
    await nextTick();
    await selectFile(wrapper, content);
    expect(wrapper.get('[role="alert"]').text()).toBe(t(key));
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined();
    expect(request).not.toHaveBeenCalled();
  });

  it('shows limits, uploads a mixed file and lists reasons numbered from one', async () => {
    const { wrapper, pinia } = mountDialog();
    saveAccessToken('a'.repeat(64), 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    await useAuthStore(pinia).initializeAsync();
    expect(wrapper.text()).toContain('2 knih');
    await selectFile(wrapper, '{"schemaVersion":1,"books":[{},{}]}');
    request.mockResolvedValueOnce({
      status: 200,
      data: {
        totalItems: 2,
        importedItems: 1,
        duplicateItems: 0,
        invalidItems: 1,
        errors: [
          {
            index: 1,
            code: 'VALIDATION_FAILED',
            errors: { title: ['REQUIRED'], rating: ['INVALID_STEP'] },
          },
        ],
      },
    });
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(request.mock.lastCall?.[0].url).toBe('/api/books/import');
    const text = wrapper.get('.result').text();
    expect(text).toContain(t('bookImport.itemNumber', { number: 2 }));
    expect(text).toContain(`${t('books.title')}: ${t('bookImport.codes.REQUIRED')}`);
    expect(text).toContain(t('bookImport.codes.INVALID_STEP'));
    expect(wrapper.emitted('imported')).toHaveLength(1);
  });

  it('explains a busy server and a lost response', async () => {
    const { wrapper, pinia } = mountDialog();
    saveAccessToken('a'.repeat(64), 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    await useAuthStore(pinia).initializeAsync();
    await selectFile(wrapper, '{"schemaVersion":1,"books":[]}');
    request.mockResolvedValueOnce(problem(503, 'SERVICE_UNAVAILABLE'));
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(t('bookImport.errors.busy'));
    request.mockRejectedValueOnce(new AxiosError('Timeout', 'ETIMEDOUT'));
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(t('bookImport.errors.outcomeUnknown'));
    expect(wrapper.emitted('imported')).toBeUndefined();
  });
});

describe('BookListExport', () => {
  async function mountExport(totalItems: number) {
    const { wrapper, pinia } = mountWith(BookListExport, {
      query: { search: 'Čapek' },
      totalItems,
      disabled: false,
    });
    useBooksStore(pinia).capabilities = {
      import: { maxFileSizeBytes: 1024, maxItems: 2 },
      export: { enabled: true },
    };
    saveAccessToken('a'.repeat(64), 900);
    request.mockResolvedValueOnce({ status: 200, data: user });
    await useAuthStore(pinia).initializeAsync();
    request.mockClear();

    return wrapper;
  }

  it('saves the downloaded file as books.json', async () => {
    const wrapper = await mountExport(2);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    // jsdom has no blob URLs; provide just the two functions the download uses.
    Object.assign(URL, { createObjectURL: () => 'blob:books', revokeObjectURL: () => undefined });
    request.mockResolvedValueOnce({ status: 200, data: new Blob(['{}']) });
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(request.mock.lastCall?.[0].url).toBe('/api/books/export');
    expect(click).toHaveBeenCalledOnce();
    const anchor = click.mock.contexts[0];
    assert(anchor instanceof HTMLAnchorElement);
    expect(anchor.download).toBe('books.json');
  });

  it('stops before the request when the result exceeds the import limit', async () => {
    const wrapper = await mountExport(3);
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(request).not.toHaveBeenCalled();
  });
});
