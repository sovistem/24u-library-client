import { mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import Toast from 'primevue/toast';
import ToastService from 'primevue/toastservice';
import { nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';

import FormField from '@/components/FormField.vue';
import { useNotification } from '@/composables/notification.composable';
import { primeVueLocale } from '@/i18n/app.i18n';

describe('form feedback', () => {
  it('links the input to its label and only describes an active error', async () => {
    const wrapper = mount({
      components: { FormField },
      props: { error: String },
      template:
        '<FormField v-slot="input" label="Název" :error="error"><input v-bind="input" /></FormField>',
    });
    const input = wrapper.get('input');
    expect(input.element.labels?.[0]).toBe(wrapper.get('label').element);
    await wrapper.setProps({ error: 'Vyplňte název.' });
    const error = wrapper.get('[role="alert"]');
    expect(error.text()).toBe('Vyplňte název.');
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(input.attributes('aria-describedby')).toBe(error.attributes('id'));
    await wrapper.setProps({ error: '' });
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(input.attributes('aria-invalid')).toBeUndefined();
    expect(input.attributes('aria-describedby')).toBeUndefined();
    wrapper.unmount();
  });

  it('removes success notifications after four seconds and keeps errors until dismissed', async () => {
    vi.useFakeTimers();
    const wrapper = mount(
      {
        components: { Toast },
        setup: useNotification,
        template: `
          <button @click="showSuccess('Uloženo'); showError('Chyba')">Test</button>
          <Toast />
        `,
      },
      { global: { plugins: [[PrimeVue, { locale: primeVueLocale }], ToastService] } },
    );
    try {
      await wrapper.get('button').trigger('click');
      expect(document.body.textContent).toContain('Uloženo');
      await vi.advanceTimersByTimeAsync(4000);
      expect(document.body.textContent).not.toContain('Uloženo');
      expect(document.body.textContent).toContain('Chyba');
      document
        .querySelector<HTMLButtonElement>('[role="alert"] button[aria-label="Zavřít"]')
        ?.click();
      await nextTick();
      expect(document.body.textContent).not.toContain('Chyba');
    } finally {
      wrapper.unmount();
      vi.useRealTimers();
    }
  });
});
