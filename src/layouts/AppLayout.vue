<script setup lang="ts">
import { computed, onMounted, onUnmounted, useTemplateRef } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'

import { routeTo } from '@/helpers/route-target.helper'
import { Route } from '@/router/route.enum'
import { useLayoutStore } from '@/stores/layout.store'

const route = useRoute()
const isBooksSection = computed(() => route.name === Route.Books || route.name === Route.BookDetail)
const root = useTemplateRef('root')
const layout = useLayoutStore()

onMounted(() => {
  if (root.value) layout.observe(root.value)
})
onUnmounted(layout.disconnect)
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
      <!-- Login and avatar actions are connected in the authentication wave. -->
      <button
        class="account-button"
        type="button"
        disabled
      >
        {{ $t('auth.login') }}
      </button>
    </header>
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

.account-button {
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
