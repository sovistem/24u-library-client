<script setup lang="ts">
import Avatar from 'primevue/avatar';
import Menu from 'primevue/menu';
import type { MenuItem } from 'primevue/menuitem';
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  useTemplateRef,
} from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';

import { useDiscardConfirmation } from '@/composables/confirmation.composable';
import { useNotification } from '@/composables/notification.composable';
import { hasUnsavedChanges } from '@/composables/unsaved-changes.composable';
import { routeTo } from '@/helpers/route-target.helper';
import { AuthStatus } from '@/enums/auth-status.enum';
import { LogoutResult } from '@/enums/logout-result.enum';
import { Route } from '@/enums/route.enum';
import { useAuthStore } from '@/stores/auth.store';
import { useLayoutStore } from '@/stores/layout.store';

const LoginDialog = defineAsyncComponent(() => import('@/components/LoginDialog.vue'));

const root = useTemplateRef('root');
const account = useTemplateRef<HTMLElement>('account');
const accountMenu = useTemplateRef<InstanceType<typeof Menu>>('accountMenu');
const loginVisible = ref(false);

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const layoutStore = useLayoutStore();
const notification = useNotification();
const confirmDiscard = useDiscardConfirmation();

const removeGuard = router.beforeEach(() => {
  if (!guarded()) {
    return true;
  }

  return confirmDiscard();
});

onMounted(() => {
  if (root.value) {
    layoutStore.observe(root.value);
  }

  window.addEventListener('beforeunload', warnBeforeUnload);
});

onUnmounted(() => {
  layoutStore.disconnect();
  removeGuard();
  window.removeEventListener('beforeunload', warnBeforeUnload);
});

// Unsaved admin input is guarded only while signed in; logout always wins and drops it.
function guarded() {
  return Boolean(authStore.verifiedUser) && hasUnsavedChanges();
}

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (guarded()) {
    event.preventDefault();
  }
}

async function logoutAsync() {
  const result = await authStore.logoutAsync();
  if (result === LogoutResult.Conflict) {
    // The server kept the session, so the avatar stays and the user is told why.
    notification.showWarning(t('auth.logoutConflict'));

    return;
  }

  // The login button replaces the avatar; keep keyboard focus in the header.
  await nextTick();
  account.value?.focus();
  if (result === LogoutResult.SignedOut) {
    notification.showSuccess(t('auth.loggedOut'));
  } else {
    notification.showWarning(t('auth.logoutUnconfirmed'));
  }
}

function closeLogin() {
  loginVisible.value = false;
  account.value?.focus();
}

const isBooksSection = computed(
  () => route.name === Route.Books || route.name === Route.BookDetail,
);
const displayName = computed(() => {
  const user = authStore.verifiedUser;
  if (!user) {
    return '';
  }

  return `${user.givenNames} ${user.familyName}`.trim() || user.username;
});
const initials = computed(() =>
  displayName.value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase())
    .join(''),
);
const accountItems = computed<MenuItem[]>(() => [
  { label: displayName.value, disabled: true },
  { separator: true },
  { label: t('auth.logout'), disabled: authStore.loggingOut, command: () => void logoutAsync() },
]);
</script>

<template>
  <div
    ref="root"
    class="app-layout"
    :class="`bp-${layoutStore.breakpoint}`"
  >
    <header class="app-header">
      <router-link
        class="logo-route"
        :to="routeTo.dashboard()"
      >
        <img
          class="logo"
          src="/branding/logo.svg"
          alt=""
        />
        {{ $t('app.title') }}
      </router-link>
      <nav
        class="app-nav"
        :aria-label="$t('navigation.main')"
      >
        <router-link
          class="app-nav-button"
          :to="routeTo.dashboard()"
        >
          {{ $t('navigation.home') }}
        </router-link>
        <router-link
          class="app-nav-button"
          :to="routeTo.books()"
          :aria-current="isBooksSection ? 'true' : undefined"
        >
          {{ $t('navigation.books') }}
        </router-link>
      </nav>
      <template v-if="authStore.verifiedUser">
        <button
          ref="account"
          class="account-avatar"
          type="button"
          aria-haspopup="menu"
          aria-controls="account-menu"
          :aria-label="t('auth.accountMenu', { name: displayName })"
          :title="displayName"
          @click="accountMenu?.toggle($event)"
        >
          <Avatar
            :label="initials"
            shape="circle"
            aria-hidden="true"
          />
        </button>
        <Menu
          id="account-menu"
          ref="accountMenu"
          :model="accountItems"
          popup
        />
      </template>
      <button
        v-else
        ref="account"
        class="account-button"
        type="button"
        aria-haspopup="dialog"
        :disabled="authStore.state.status === AuthStatus.Initializing"
        @click="loginVisible = true"
      >
        {{ $t('auth.login') }}
      </button>
    </header>
    <login-dialog
      v-if="loginVisible"
      @closed="closeLogin"
    />
    <main>
      <router-view />
    </main>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/abstracts/breakpoints' as bp;

.app-layout {
  height: 100dvh;
}

.app-header {
  display: grid;
  grid-template-areas:
    'brand account'
    'navigation navigation';
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: var(--library-space-2);
  padding: var(--library-space-2) var(--library-space-4);
  background: var(--library-primary);
  color: var(--text-white);

  @include bp.breakpoint-up(md) {
    grid-template-areas: 'brand navigation account';
    grid-template-columns: auto 1fr auto;
    gap: var(--library-space-8);
    padding: var(--library-space-3) var(--library-space-6);
  }

  a {
    color: inherit;
  }

  a:focus-visible {
    outline-color: currentColor;
  }
}

.logo-route {
  grid-area: brand;
  display: flex;
  align-items: center;
  gap: var(--library-space-2);
  justify-self: start;
  min-height: 44px;
  font-size: var(--library-font-size-lg);
  font-weight: var(--library-weight-semibold);

  @include bp.breakpoint-up(md) {
    font-size: var(--library-font-size-h2);
  }
}

.logo {
  width: 2rem;
  height: 2rem;
}

.app-nav {
  grid-area: navigation;
  display: flex;
  gap: var(--library-space-2);
}

.app-nav-button {
  flex: 1;
  display: grid;
  place-items: center;
  min-height: 44px;
  padding-inline: var(--library-space-4);
  border-radius: var(--library-space-2);

  @include bp.breakpoint-up(md) {
    flex: none;
  }

  &:hover {
    background: var(--library-secondary);
  }

  &:active {
    background: var(--library-tertiary);
  }

  &[aria-current] {
    box-shadow: inset 0 -2px currentColor;
  }
}

.account-avatar {
  cursor: pointer;
  grid-area: account;
  display: grid;
  place-items: center;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;

  &:focus-visible {
    outline-color: var(--text-white);
  }
}

.account-button {
  cursor: pointer;
  grid-area: account;
  min-height: 44px;
  padding-inline: var(--library-space-2);
  border: 1px solid currentColor;
  border-radius: var(--library-space-2);
  background: transparent;
  color: inherit;
  font-size: var(--library-font-size-sm);

  &:disabled {
    opacity: 0.7;
  }
}

main {
  padding: var(--library-space-4);

  @include bp.breakpoint-up(sm) {
    padding: var(--library-space-6);
  }

  @include bp.breakpoint-up(lg) {
    padding: var(--library-space-8);
  }
}
</style>
