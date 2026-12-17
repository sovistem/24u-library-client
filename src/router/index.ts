import { createRouter, createWebHistory } from 'vue-router'

import { routes } from './route.registry'
import { scrollBehavior } from './scroll-behavior.helper'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior,
})

export default router
