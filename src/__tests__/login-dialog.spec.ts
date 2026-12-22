import { flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import PrimeVue from 'primevue/config';
import { nextTick } from 'vue';
import { afterEach, expect, it } from 'vitest';

import { AnonymousApi, anonymousApiKey } from '@/api/api';
import LoginDialog from '@/components/LoginDialog.vue';
import { clearAccessToken } from '@/helpers/access-token.helper';
import { i18n, primeVueLocale } from '@/i18n/app.i18n';
import { AuthStatus } from '@/enums/auth-status.enum';
import { useAuthStore } from '@/stores/auth.store';
import { mockAxiosAdapter } from './axios-adapter.helper';

const request = mockAxiosAdapter();

afterEach(() => {
  clearAccessToken();
  document.body.replaceChildren();
});

it('validates both fields, prevents duplicate login and verifies the user on retry', async () => {
  const pinia = createPinia();
  const wrapper = mount(LoginDialog, {
    attachTo: document.body,
    global: {
      plugins: [pinia, i18n, [PrimeVue, { locale: primeVueLocale }]],
      provide: { [anonymousApiKey]: new AnonymousApi('http://localhost:8080') },
      stubs: { teleport: true },
    },
  });
  await nextTick();
  const form = wrapper.get('form');
  const username = wrapper.get<HTMLInputElement>('input[name="username"]');
  const password = wrapper.get<HTMLInputElement>('input[name="password"]');
  await form.trigger('submit');
  expect(wrapper.findAll('[role="alert"]')).toHaveLength(2);
  expect(document.activeElement).toBe(username.element);
  expect(request).not.toHaveBeenCalled();

  await username.setValue('admin');
  expect(wrapper.findAll('[role="alert"]')).toHaveLength(1);
  await password.setValue(' example ');
  request.mockResolvedValueOnce({ status: 401, data: { title: 'private detail' } });
  await Promise.all([form.trigger('submit'), form.trigger('submit')]);
  await flushPromises();
  expect(request).toHaveBeenCalledOnce();
  expect(wrapper.get('[role="alert"]').text()).toBe(i18n.global.t('auth.failed'));
  expect(username.element.value).toBe('admin');
  expect(password.element.value).toBe('');
  expect(document.activeElement).toBe(password.element);

  request
    .mockResolvedValueOnce({ status: 200, data: { accessToken: 'c'.repeat(64), expiresIn: 900 } })
    .mockResolvedValueOnce({
      status: 200,
      data: {
        id: '01936abc-7def-7000-8000-123456789abc',
        username: 'admin',
        givenNames: 'Jan',
        familyName: 'Novák',
      },
    });
  await password.setValue(' example ');
  await form.trigger('submit');
  await flushPromises();
  expect(request.mock.calls.map(([config]) => config.url)).toEqual([
    '/api/auth/login',
    '/api/auth/login',
    '/api/auth/me',
  ]);
  expect(useAuthStore(pinia).state.status).toBe(AuthStatus.Authenticated);
  expect(wrapper.find('form').exists()).toBe(false);
  wrapper.unmount();
});
