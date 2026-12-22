import type { RouterScrollBehavior } from 'vue-router';

import { Route } from '@/enums/route.enum';

function isCatalog(name: Route | undefined) {
  return name === Route.Books || name === Route.BookDetail;
}

/** Router scroll behaviour: restore saved positions, otherwise scroll to top. */
export const scrollBehavior: RouterScrollBehavior = (to, from, savedPosition) => {
  if (savedPosition) {
    return savedPosition;
  }

  // The detail overlays the existing catalog. Leave its viewport untouched.
  if (isCatalog(from.name) && isCatalog(to.name)) {
    return false;
  }

  return { left: 0, top: 0 };
};
