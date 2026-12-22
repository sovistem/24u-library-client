# AGENTS.md – Library frontend
Revize 5 | 18. 12. 2026

## Kontext a hranice
Společná dokumentace je v backend repo (sibling `../24u-library-server/docs/`, skutečnou cestu ověř). Před prací čti REQUIREMENTS, DECISIONS, DATA_MODEL, API_DESIGN, SECURITY, UX_DESIGN; také místní README, DEVELOPMENT_STATUS, package.json/lock, kód, testy, git status. Pokud IDE sandbox sibling neumožňuje, požádej o zpřístupnění přes workspace nebo explicitní předání dokumentů; nevymýšlej kontrakty. Dokumentace v backendu je jediná autoritativní kopie. Needituj backend bez pověření. Schválené změny architektury pouze se souhlasem vlastníka a aktualizací společných docs.

## Stack a pravidla
Vue 3 Composition API, TypeScript, Vite, PrimeVue, vlastní SCSS, Vue Router, Pinia setup stores, Axios, Valibot, vue-i18n (cs). Anglické názvy v kódu; UI texty přes i18n včetně aria/tooltipů. Bez dalšího UI frameworku, bez předčasných abstrakcí. Dodrž stávající lint a strict TS, nepoužívej any jako zkratku. Reuse komponenty přiměřeně DRY/KISS/YAGNI/SOLID.

- Jeden veřejný katalog, login modal, avatar/menu a admin akce podmíněně. Detail route-driven `/books/{id}`, overlay Drawer vpravo, edit icon v headeru, create/edit bez nové URL. Zachovat query a stav katalogu; focus, Esc, not-found, loading, empty, dirty form guard. Backend je security boundary.
- PrimeVue DataTable lazy, server search/filter/sort/page; pageSize default 10. Debounce a cancel stale requests; shared query pro print bez stránkování. Import file + souhrn, capability limity, export mimo aktuální plán. Nezdvojovat business validaci jako jedinou ochranu; mapovat serverové error codes do i18n.
- D-39 pro demo. V Pinia držet stav relace, do localStorage uložit pouze access token a absolutní expiraci. Refresh jen v HttpOnly cookie. Žádné tokeny v sessionStorage, URL či logu. Ověřit XSS, žádný raw HTML ani citlivý console.log. Web Locks, storage a single-flight dle SECURITY.md. Bez slepého retry zápisů. Obecná chyba loginu, logout/expiry zachová katalog a odstraní admin stav.
- D-40. Bez modulů, src/api/services má jednu metodu na endpoint. Valibot DTO, LocalData pro formuláře, konvence a kroky viz DEVELOPMENT_STATUS.md. Jeden setup store na datové view, načítání ve store, composable až při opakování. Typované navigační cíle bez lokálních stringů, stránky načítat dynamicky. Struktura, výjimky a příklady viz README.md (Project structure and naming). TS soubory kebab-case.type.ts včetně testů, Vue komponenty PascalCase.vue, v šabloně kebab-case (jednoslovné PrimeVue PascalCase). Enumy v src/enums. Středníky, složené závorky u každého if, JSDoc u exportů, bez console – hlídá Prettier a ESLint. Validace přes parseDto (ParseResult), pole formuláře odvozovat ze schématu. Mezi adresáři src importuj přes @/. Společné SCSS barvy pro základ, hover a stisk.
- U všech formulářů parsuj pracovní data přes Valibot na DTO v LocalData. Podle celé cesty každé chyby zobraz přeloženou zprávu přímo u příslušného pole přes FormField. Neopakuj validaci v komponentě ani chyby polí v Toastu. Při neúspěchu neodesílej požadavek.
- F-10. Veřejné runtime nastavení v public/config.js bez secrets. Číst window.config pouze v src/externalconfig.ts, před startem ověřit přes Valibot a dále používat typovaný výstup.
- Responzivita: mobile-first SCSS mapa + CSS variables, jeden ResizeObserver v LayoutStore, AppLayout nastavuje třídu bp-xs až bp-xxl, cleanup subscriptions. CSS pro běžný layout. Viz UX_DESIGN.md.
- MVP podle [zadání](Zadani_web_fm_ux.pdf) má přednost před P1. CI je mimo aktuální plán (rozhodnutí vlastníka 18. 12. 2026). Vitest cílit na vlastní rizikovou logiku (relace, DTO, query, chyby API). UI a více záložek ověřovat ručně. Nezavádět Playwright ani Storybook. Build z lockfile, ověř dostupné skripty; audit bez automatického force fix.

- Vlastní ikony přidávej jako Vue komponenty s inline SVG v `src/components/icons/`. Nepoužívej ikonový font ani třídy PrimeIcons.

## Workflow a Definition of Done
1. Zjisti stav, relevantní kontrakt, plán a dotčené soubory. Implementuj pouze zadaný slice, ne celou app.
2. Průběžně ověř dotčené části. Po funkčním celku spusť lint, typovou kontrolu, build a testy podle dostupných skriptů a projdi relevantní UX scénáře. Uveď skutečné příkazy a výsledky, neověřené označ.
3. Zkontroluj diff, secrets, accessibility, mobil, regressions a API kompatibilitu. Nepřepisuj uživatelovy změny. Žádný commit/push bez pokynu nebo schváleného workflow, žádné destruktivní git operace.
4. V docs/DEVELOPMENT_STATUS.md označ dokončený krok a přímo pod něj přidej stručné odrážky ve formátu `cesta k souboru` – co se změnilo a proč. Související soubory seskup. Pokud se nic neupravovalo, uveď to. Přidej krátký výsledek ověření s datem a případné otevřené body. Nevytvářej druhý deník změn. P0 před bonusy; termín 18. 12. 2026, FileMaker dle vlastníka hotov.
5. Při uzavření každé vlny přidej na konec její sekce v `docs/DEVELOPMENT_STATUS.md` nadpis „Souhrn vlny N – dokončeno X/Y“. Vypiš všechny kroky v pořadí, každý jednou krátkou odrážkou s číslem a výsledkem. Odložené či nedokončené kroky výslovně označ. Stejný přehled uveď v závěrečné zprávě uživateli.
