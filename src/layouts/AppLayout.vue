<script setup lang="ts">
import {
  defineAsyncComponent,
  computed,
  nextTick,
  ref,
  onMounted,
  onUnmounted,
  useTemplateRef,
} from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Avatar from 'primevue/avatar'
import Menu from 'primevue/menu'
import type { MenuItem } from 'primevue/menuitem'

import { useConfirmation } from '@/composables/confirmation.composable'
import { useNotification } from '@/composables/notification.composable'
import { hasUnsavedChanges } from '@/composables/unsaved-changes.composable'

import { useAuthStore } from '@/stores/auth.store'
import { routeTo } from '@/helpers/route-target.helper'
import { Route } from '@/router/route.enum'
import { useLayoutStore } from '@/stores/layout.store'

const LoginDialog = defineAsyncComponent(() => import('@/components/LoginDialog.vue'))
const auth = useAuthStore()
const loginVisible = ref(false)
const account = useTemplateRef<HTMLElement>('account')
const route = useRoute()
const isBooksSection = computed(() => route.name === Route.Books || route.name === Route.BookDetail)
const root = useTemplateRef('root')
const layout = useLayoutStore()
const { t } = useI18n()
const notification = useNotification()
const accountMenu = useTemplateRef<InstanceType<typeof Menu>>('accountMenu')

const displayName = computed(() => {
  const user = auth.verifiedUser
  if (!user) return ''
  return `${user.givenNames} ${user.familyName}`.trim() || user.username
})
const initials = computed(() =>
  displayName.value
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toLocaleUpperCase())
    .join(''),
)
const accountItems = computed<MenuItem[]>(() => [
  { label: displayName.value, disabled: true },
  { separator: true },
  { label: t('auth.logout'), disabled: auth.loggingOut, command: () => void logoutAsync() },
])

async function logoutAsync() {
  const result = await auth.logoutAsync()
  if (result === 'conflict') {
    // The server kept the session, so the avatar stays and the user is told why.
    notification.showWarning(t('auth.logoutConflict'))
    return
  }
  // The login button replaces the avatar; keep keyboard focus in the header.
  await nextTick()
  account.value?.focus()
  if (result === 'signedOut') notification.showSuccess(t('auth.loggedOut'))
  else notification.showWarning(t('auth.logoutUnconfirmed'))
}

function closeLogin() {
  loginVisible.value = false
  account.value?.focus()
}

const confirm = useConfirmation()
// Unsaved admin input is guarded only while signed in; logout always wins and drops it.
const guarded = () => Boolean(auth.verifiedUser) && hasUnsavedChanges()
const removeGuard = useRouter().beforeEach(() => {
  if (!guarded()) return true
  return confirm({
    header: t('bookForm.discardTitle'),
    message: t('bookForm.discardMessage'),
    acceptLabel: t('bookForm.discard'),
    rejectLabel: t('bookForm.keepEditing'),
    danger: true,
  })
})
const warnBeforeUnload = (event: BeforeUnloadEvent) => {
  if (guarded()) event.preventDefault()
}

onMounted(() => {
  if (root.value) layout.observe(root.value)
  window.addEventListener('beforeunload', warnBeforeUnload)
})
onUnmounted(() => {
  layout.disconnect()
  removeGuard()
  window.removeEventListener('beforeunload', warnBeforeUnload)
})
</script>

<template>
  <div
    ref="root"
    v-breakpoint
    class="app-layout"
  >
    <header class="app-header">
      <RouterLink
        class="logo-route"
        :to="routeTo.dashboard()"
      >
        <img
          class="logo"
          src="/branding/logo.svg"
          alt=""
        />
        {{ $t('app.title') }}
      </RouterLink>
      <nav
        class="app-nav"
        :aria-label="$t('navigation.main')"
      >
        <RouterLink
          class="app-nav-button"
          :to="routeTo.dashboard()"
        >
          {{ $t('navigation.home') }}
        </RouterLink>
        <RouterLink
          class="app-nav-button"
          :to="routeTo.books()"
          :aria-current="isBooksSection ? 'true' : undefined"
        >
          {{ $t('navigation.books') }}
        </RouterLink>
      </nav>
      <template v-if="auth.verifiedUser">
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
        :disabled="auth.state.status === 'initializing'"
        @click="loginVisible = true"
      >
        {{ $t('auth.login') }}
      </button>
    </header>
    <LoginDialog
      v-if="loginVisible"
      @closed="closeLogin"
    />
    <main>
      <RouterView />
    </main>
  </div>
</template>

<style scoped lang="scss">
@use '@/assets/styles/abstracts/breakpoints' as bp;

.app-layout {
  height: 100vh;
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
