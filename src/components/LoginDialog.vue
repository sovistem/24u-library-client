<script setup lang="ts">
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import { computed, nextTick, ref, useTemplateRef } from 'vue';

import FormField from '@/components/FormField.vue';
import { LoginLocalData } from '@/model/localData/login-form.data';
import { useAuthStore } from '@/stores/auth.store';

const emit = defineEmits<{
  /** The leave animation finished, so the parent may unmount the dialog. */
  closed: [];
}>();

const form = useTemplateRef('form');
const visible = ref(true);
const login = ref(new LoginLocalData());
const submitted = ref(false);
const submitting = ref(false);
const failed = ref(false);

const authStore = useAuthStore();

async function submitAsync() {
  if (submitting.value) {
    return;
  }

  submitted.value = true;
  failed.value = false;
  const { credentials } = validation.value;
  if (!credentials) {
    await nextTick();
    form.value?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();

    return;
  }

  submitting.value = true;
  try {
    if (await authStore.loginAsync(() => credentials)) {
      visible.value = false;
    } else {
      failed.value = true;
    }
  } catch {
    failed.value = true;
  } finally {
    submitting.value = false;
  }

  if (failed.value) {
    submitted.value = false;
    login.value.values.password = '';
    await nextTick();
    form.value?.querySelector<HTMLInputElement>('input[type="password"]')?.focus();
  }
}

const validation = computed(() => login.value.parse());
const errors = computed(() => (submitted.value ? validation.value.errors : {}));
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="$t('auth.title')"
    :draggable="false"
    :closable="!submitting"
    :close-on-escape="!submitting"
    @after-hide="emit('closed')"
  >
    <form
      ref="form"
      :aria-busy="submitting"
      @submit.prevent="submitAsync"
      @input="failed = false"
    >
      <form-field
        v-slot="field"
        :label="$t('auth.username')"
        :error="errors.username && $t(errors.username)"
      >
        <input-text
          v-bind="field"
          v-model="login.values.username"
          name="username"
          autocomplete="username"
          autofocus
          :disabled="submitting"
          :invalid="!!errors.username"
        />
      </form-field>
      <form-field
        v-slot="field"
        :label="$t('auth.password')"
        :error="errors.password && $t(errors.password)"
      >
        <input-text
          v-bind="field"
          v-model="login.values.password"
          name="password"
          type="password"
          autocomplete="current-password"
          :disabled="submitting"
          :invalid="!!errors.password"
        />
      </form-field>
      <div
        v-if="failed"
        role="alert"
      >
        {{ $t('auth.failed') }}
      </div>
      <Button
        type="submit"
        :label="$t('auth.login')"
        :loading="submitting"
        :disabled="submitting"
      />
    </form>
  </Dialog>
</template>

<style scoped lang="scss">
form {
  display: grid;
  gap: var(--library-space-4);
  width: min(20rem, 75vw);
  grid-template-columns: minmax(0, 1fr);
}

input {
  min-width: 0;
  width: 100%;
}

[role='alert'] {
  color: var(--p-red-700);
}
</style>
