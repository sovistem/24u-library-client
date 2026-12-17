# Stav vývoje frontendu Library

17. 12. 2026 · Odevzdání 18. 12. 2026

## Aktuální stav

FileMaker je podle vlastníka dokončen. Backend hlásí hotové funkce po krok 6.11. Společný build a integrace čekají na ověření. Klient má Vue, Router, Pinia, TypeScript, Vite, Sass a Vitest. App.vue vykresluje společný AppLayout s RouterView. Dashboard a Books mají vlastní setup stores a vzájemné odkazy. Vlny 1 a 2 dokončeny. Následuje 3.1, výběr primární barvy, fontu a mobilní navigace.

Přednost mají P0, včetně společné instalace. Při nedostatku času odložit P2 a potom volitelné P1. Společné kontrakty a rozhodnutí vede 24u-library-server/docs, zejména D-36 až D-40. Tento dokument eviduje realizaci klienta.

## Dohody a pracovní volby

- F-01 až F-04. Výchozí návrh je světlá Aura, petrolejová barva, lokální Inter a horizontální header. Přesný odstín a font potvrdit v 3.1 před přidáním fontové závislosti. SCSS má jeden zdroj barev. Primární je základ, sekundární hover, terciární stisk (:active). Pro tmavší odstíny použít sass:color a color.adjust, ověřit čitelnost a viditelný focus.
- F-05. TypeScript používá kebab-case.type.ts, např. environment.enum.ts, books.service.ts, books.store.ts a book-write.request.ts. Vue komponenty PascalCase.vue, třídy PascalCase, metody camelCase, asynchronní metody se suffixem Async. Kód a komentáře anglicky.
- F-06 a F-07. Schémata Valibot v src/api/dto jsou zdrojem typů DTO. Výstup přes InferOutput, pro rozepsané formuláře DeepPartial<InferInput> nad příslušným schématem. LocalData drží pracovní kopii, inicializuje, resetuje a vrací buď chyby s cestami polí, nebo validovaný výstup pro službu. Rozlišit prázdný vstup, null a vynechanou hodnotu. Neodesílat částečný model. Pro odpovědi stačí schéma a výstup. Neplatnou odpověď hlásit odděleně od chyb uživatelského vstupu. Server validuje nezávisle.
- F-08. Bez modulů. Společná doprava v src/api/api.ts, src/api/services má jednu metodu pro každý používaný endpoint. Služby neřídí UI. Komponenty a Pinia setup stores používají Composition API. V src/views má každé datové view jeden vlastní store v src/stores. DashboardStore a BooksStore orchestrují načítání. Detail sdílí BooksStore. AuthStore a LayoutStore jsou společné. Čistě statická 404 nepotřebuje prázdný store. Načítání tabulky vyčlenit do composable až při opakovaném použití.
- Při odchodu z view ukončit nepotřebné požadavky a sledování. Při návratu ověřit aktuálnost dat. URL je autorita pro query a ID. Koncept formuláře zůstává lokální. Přidání, editace, import a login bez samostatné URL.
- F-09. Konfigurovat pouze origin API (`apiOrigin`), např. `http://localhost:8080` nebo `https://api.test.com`. Každá metoda služby uvádí celou cestu od kořene včetně `/api`. Při vývoji přímé volání s CORS, v Dockeru společný origin. Statické UI texty, validace, aria a tooltipy přes vue-i18n v češtině.
- F-10. Veřejná konfigurace po vzoru eSigno GO. V index.html načíst /config.js z public před vstupním modulem. src/externalconfig.ts ověří window.config jako unknown přes Valibot safeParse a vystaví typovaný výstup InferOutput. Pouze tento soubor čte globální objekt. Validovat před vytvořením API klienta, obnovou relace a mountem. Při chybě zastavit start a zobrazit lokalizovaný název chybného pole bez výpisu hodnot. Konfigurace je veřejný spustitelný skript, měnit ji smí jen správce nasazení. Žádné tokeny ani tajné údaje. Změny se projeví po obnovení stránky bez nového buildu.
- D-39. Pouze pro demo přijato riziko odcizení access tokenu při XSS. V localStorage jen access a absolutní expirace, v Pinia také identita. Refresh pouze v HttpOnly cookie. Úklid historie expirovaných relací zůstává samostatný návrh backendu.

## Implementační plán

## Vlna 1 – Základ projektu a závislosti · P0

- [x] 1.1 Zkontrolovat Node, npm, package.json, lockfile, aliasy, TS a stav Gitu.
  - `README.md`, `docs/DEVELOPMENT_STATUS.md` – oddělen origin API od cest ve službách, aby šlo změnit server bez úprav endpointů.
  - Ověřeno 17. 12. 2026 – Node 22.23.1, npm 12.1.0, všech 27 přímých závislostí odpovídá lockfile. Strict TS a alias @ fungují v konfiguraci. Node typy cílí na verzi 26.
- [x] 1.2 Ověřit výchozí build, type-check, lint a unit testy.
  - `docs/DEVELOPMENT_STATUS.md` – zaznamenány výsledky před odstraněním ukázkové aplikace pro pozdější porovnání.
  - `docs/AGENTS.md` – sjednocen stručný zápis změn přímo u kroků, aby se historie neduplikovala.
  - Ověřeno 17. 12. 2026 – `npm run type-check`, `npm run build-only` (JS 90,62 kB, gzip 35,25 kB), `node_modules/.bin/eslint .`, `node_modules/.bin/oxlint .` a `npm run test:unit -- --run` prošly. Jediný test kontroluje ukázkový text.
- [x] 1.3 Odstranit ukázkový obsah a upravit výchozí test.
  - `src/App.vue`, `src/__tests__/App.spec.ts` – ukázku nahradil RouterView. Test ověřuje vykreslení aktivní stránky přes izolovaný paměťový router.
  - `src/stores/counter.ts`, `public/favicon.ico`, `index.html` – odstraněno nepoužité počítadlo a logo Vue, nastaven název Library a jazyk cs.
  - `README.md`, `docs/DEVELOPMENT_STATUS.md` – popsán dočasný stav před přidáním stránek.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, npm run test:unit -- --run (1/1), ESLint a Oxlint bez oprav prošly. V prohlížeči neověřeno.
- [x] 1.4 Zavést plochou strukturu a konvence F-05.
  - `README.md`, `docs/AGENTS.md` – mapa adresářů a příklady F-05 pro jednotné umístění a názvy souborů. Prázdné složky jsou zatím jen lokální.
  - `src/main.ts`, `src/__tests__/App.spec.ts` → `src/__tests__/app-root.spec.ts` – sjednoceny importy mezi adresáři přes @/ a název testu podle F-05. Přejmenování rozliší Git i na macOS.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, npm run test:unit -- --run (1/1), ESLint a Oxlint bez oprav prošly.
- [x] 1.5 Ověřit kompatibilitu a licenci PrimeVue 4, instalovat primevue@4, @primeuix/themes a primeicons.
  - `package.json`, `package-lock.json` – přidány primevue 4.5.5, @primeuix/themes 2.0.3 a primeicons 7.0.0. Všechny tři licence MIT ověřeny v balíčcích. Core vyžaduje Vue ^3.5.0, s motivy sdílí @primeuix/styled 0.7.4.
  - Ověřeno 17. 12. 2026 – npm ls, samostatný Vite build v paměti s Aura, Button a fontem PrimeIcons, npm run build, Vitest 1/1, ESLint a Oxlint prošly. Registrace a vizuální kontrola ve vlně 3.
  - npm audit --omit=dev bez nálezů. Plný audit hlásí 5 středně závažných nálezů ve stromu @vue/test-utils. Posoudit v 1.9 bez automatických oprav.
- [x] 1.6 Přidat vue-i18n@11, český locale a základ překladů.
  - `package.json`, `package-lock.json`, `src/main.ts`, `src/i18n/app.i18n.ts` – registrace vue-i18n 11.5.2 v režimu Composition API pouze pro cs.
  - `../src/i18n/locales/cs.json`, `src/App.vue` – společné české texty pro navigaci, akce, dashboard, knihy a přihlášení. Titulek a jazyk dokumentu vycházejí z i18n.
  - `src/__tests__/app-root.spec.ts` – test ověřuje i český titulek a jazyk v jsdom.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, Vitest 1/1, ESLint a Oxlint. JS po gzip 57,27 kB. Lokalizace PrimeVue patří do 3.8.
- [x] 1.7 Přidat axios a valibot. Ověřit typy a zamčené verze.
  - `package.json`, `package-lock.json` – Axios 1.22.0 pro HTTP a Valibot 1.6.0 pro validaci konfigurace a DTO. Lokální verze všech přímých závislostí odpovídají lockfilu.
  - Ověřeno 17. 12. 2026 – strict TS v paměti ověřil AxiosResponse, AbortSignal a rozdíl InferInput/InferOutput včetně odmítnutí chybných typů. Build, Vitest 1/1, ESLint a Oxlint prošly. Produkční audit čistý, celkový audit stále hlásí 5 středně závažných nálezů.
- [x] 1.8 Ověřit Vite, strict TS, aliasy a vývojové nástroje. Zavést runtime konfiguraci dle F-10.
  - `public/config.js`, `index.html`, `README.md` – načtení apiOrigin před aplikačním modulem a postup změny bez rebuildu.
  - `src/externalconfig.ts`, `src/main.ts`, `../src/i18n/locales/cs.json` – validace Valibot před mountem, české chyby bez hodnot vstupu.
  - `vite.config.ts`, `vitest.config.ts` – Vue DevTools jen pro vývojový server. Strict TS a alias @ ověřeny bez změny tsconfig.
  - `src/__tests__/externalconfig.spec.ts` – platné a chybné originy, zastavení startu bez konfigurace.
  - Ověřeno 17. 12. 2026 – npm run build, Vitest 20/20, ESLint a Oxlint. Vite resolveConfig potvrdil oddělení DevTools. dist/config.js odpovídá zdroji. Reálný prohlížeč a API zatím neověřeny.
- [x] 1.9 Ověřit npm ci, audit bez force fix, build, typy, lint a testy.
  - `vite.config.ts`, `package.json`, `.run/Library frontend.run.xml` – neúčinné resolve.build.server nahrazeno samostatným dev:ide pro WebStorm na portu 10000. Běžné dev a nasazení beze změny.
  - `README.md` – spuštění a potřebné vývojové CORS a CSRF nastavení serveru pro port 10000. Backend nezměněn.
  - 17. 12. 2026 v čisté kopii prošly npm ci (lockfile beze změny), npm run type-check, npm run build-only, ESLint a Oxlint bez oprav, Vitest 20/20 a dev:ide HTTP 200. GUI WebStormu neověřeno. npm nepovolilo instalační skripty @parcel/watcher a fsevents.
  - npm audit --omit=dev čistý. Plný audit hlásí 5 středních nálezů ve stromu @vue/test-utils. Navržený downgrade na 2.4.11 neproveden.
- [x] 1.10 Doplnit ověřené předpoklady a příkazy do anglického README.
  - `README.md` – anglický návod pro terminál, WebStorm, volitelný backend, ověření startu, build a řešení potíží.
  - `.run/Library frontend.run.xml` – přepnuto z odstraněného dev:ide na aktuální dev. Od tohoto kroku IDE i terminál používají port 10000. Před integrací doplnit origin do vývojového CORS a CSRF backendu.
  - Ověřeno 17. 12. 2026 – npm run dev (HTTP 200 pro / a /config.js), npm run build, Vitest 20/20, ESLint, Oxlint, místní odkazy, názvy skriptů a XML. GUI IDE a společné nasazení neověřeny.

### Souhrn vlny 1 – dokončeno 10/10

- **1.1** Kontrola prostředí, závislostí a lockfilu.
- **1.2** Ověření výchozího buildu, typů, lintu a testů.
- **1.3** Odstranění ukázkového obsahu a úprava testu aplikace.
- **1.4** Struktura projektu a konvence pojmenování.
- **1.5** Kontrola licencí a instalace PrimeVue 4, motivů a PrimeIcons.
- **1.6** Nastavení vue-i18n a základních českých překladů.
- **1.7** Instalace Axios a Valibotu, ověření typů a verzí.
- **1.8** Kontrola Vite a TypeScriptu, načítání a validace `config.js`.
- **1.9** Čistá instalace, audit závislostí, build a testy.
- **1.10** Anglické README a sjednocení spouštění v terminálu a WebStormu.

## Vlna 2 – Routování a navigace · P0

- [x] 2.1 Definovat jediný registr pojmenovaných rout a cest.
  - `src/router/route.enum.ts`, `src/router/route.registry.ts` – názvy a úplná mapa cest nezávislá na inicializaci routeru. Detail vychází z cesty katalogu.
  - `src/__tests__/app-root.spec.ts`, `src/__tests__/route-registry.spec.ts` – pojmenovaná navigace a ověření cest, ID a neznámých URL v paměťovém routeru.
  - `README.md` – rozlišení registru a budoucí registrace stránek v 2.4.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, npm run test:unit -- --run (26/26), ESLint, Oxlint a Prettier. Navigace v prohlížeči čeká na stránky.
- [x] 2.2 Typovat parametry včetně povinného ID detailu.
  - `src/router/route-params.type.ts` – společná mapa pro Vue Router a RouteTarget. Ten vyžaduje řetězcové id detailu i tam, kde přímé volání routeru dovoluje params vynechat.
  - `src/__tests__/route-registry.spec.ts` – kontrola typů, chybějícího ID za běhu a segmentů neznámé URL.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, npm run test:unit -- --run (29/29), ESLint, Oxlint a Prettier. Zatím jen paměťový router.
- [x] 2.3 Připravit typované cíle pro RouterLink, push a replace včetně query.
  - `src/router/route-target.helper.ts`, `src/router/route-params.type.ts` – routeTo pro pojmenované cíle, volitelné BooksQuery pouze na katalogu a detailu. Aktuální query předává volající.
  - `src/__tests__/app-root.spec.ts`, `src/__tests__/route-registry.spec.ts` – test odkazu, push a replace se zachováním query včetně diakritiky a ampersandu, kontrola typů.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, npm run test:unit -- --run (31/31), ESLint, Oxlint a Prettier. Normalizace vstupní URL patří do 5.4.
- [x] 2.4 Registrovat routy s dynamickými importy všech stránek.
  - `src/router/route.registry.ts`, `src/router/index.ts` – čtyři pojmenované routy s dynamickými importy. Katalog a detail sdílejí BooksView pro zachování stránky.
  - `src/views/{Dashboard,Books,NotFound}View.vue`, `../src/i18n/locales/cs.json`, `README.md` – lokalizované nadpisy a očekávaný obsah jednotlivých URL.
  - `src/__tests__/{app-root,route-registry}.spec.ts` – místo náhradních rout testují skutečný registr, přechody a zachování obsahu katalogu.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, tři samostatné dynamické importy v dist, npm run test:unit -- --run (32/32), ESLint, Oxlint a Prettier. Prohlížeč a F5 v kroku 2.9.
- [x] 2.5 Připravit AppLayout a RouterView.
  - `src/App.vue`, `src/layouts/AppLayout.vue` – společný layout obsahuje RouterView v prvku main. Při navigaci se mění pouze obsah stránky.
  - `src/__tests__/app-root.spec.ts` – ověřuje zachování stejného prvku main mezi routami a obsahu katalogu při otevření detailu.
  - Ověřeno 17. 12. 2026 – npm run build včetně typů, npm run test:unit -- --run (32/32 v jsdom), ESLint, Oxlint a Prettier.
- [x] 2.6 Zapojit Dashboard na / a Books na /books včetně jejich setup stores.
  - `src/stores/dashboard.store.ts`, `src/stores/books.store.ts` – oddělený stav celkového počtu knih a počtu výsledků. Hodnota null odlišuje neznámý údaj od nuly.
  - `src/views/DashboardView.vue`, `src/views/BooksView.vue`, `../src/i18n/locales/cs.json`, `README.md` – zobrazení stavů a typované odkazy mezi stránkami před napojením API ve vlnách 4 a 5.
  - `src/__tests__/app-root.spec.ts` – test oddělených počtů, reaktivity a odkazů. Ověřeno 17. 12. 2026 přes npm run build včetně typů, npm run test:unit -- --run (33/33 v jsdom), ESLint, Oxlint a Prettier.
- [x] 2.7 Pro /books/:id zachovat stejnou instanci katalogu, jeho store a pozici.
  - `src/router/index.ts`, `src/router/scroll-behavior.helper.ts` – při navigaci uvnitř katalogu ponechat posun, při pohybu historií obnovit uloženou pozici. Ostatní stránky začínají nahoře.
  - `src/__tests__/app-root.spec.ts` – ověření identity BooksView a Pinia store, výsledků, předané query a pravidel posunu při změně ID a návratu.
  - `src/i18n/app.i18n.ts` – upraven import po souběžném přesunu překladu do locales.
  - 17. 12. 2026 – npm run build, Vitest 35/35, ESLint, Oxlint a Prettier prošly. Chrome na dočasně prodloužené stránce zachoval 830 px a query při push, zpět, vpřed i replace. Zopakovat s reálnou tabulkou a Drawerem ve vlně 6.
- [x] 2.8 Odlišit neznámou URL od neexistující knihy v Draweru.
  - `src/views/{Books,NotFound}View.vue`, `src/components/BookDetailDrawer.vue`, `src/i18n/locales/cs.json` – samostatná 404 stránky, lazy Drawer nad katalogem, návrat se zachováním query.
  - `src/main.ts`, `src/externalconfig.ts` – základní Aura pro PrimeVue a předání validované konfigurace. Vlastní motiv ve vlně 3.
  - `src/api/dto/book-detail.response.ts`, `src/api/services/books.service.ts`, `src/stores/books.store.ts` – minimální GET detailu (id a title), rozlišení neplatného UUID, 404 NOT_FOUND a jiných chyb, retry a rušení požadavků. Ve vlně 4 převést Axios na společné Api, ve vlně 6 rozšířit existující DTO a Drawer.
  - `src/__tests__/app-root.spec.ts`, `README.md` – scénáře chyb a postup ověření. 17. 12. 2026 prošly npm run build, Vitest 38/38, ESLint, Oxlint a Prettier. Chrome potvrdil neplatné ID, focus a Escape se zachováním query. Odpovědi API simulovány, živá integrace čeká na CORS pro port 10000.
- [x] 2.9 Ověřit historii, přímé odkazy, reload a oddělené chunky stránek.
  - `README.md`, `docs/DEVELOPMENT_STATUS.md` – výsledky kontrol a uzavření vlny. Aplikační kód beze změn.
  - 17. 12. 2026 – npm run build, npm run test:unit -- --run (38/38), ESLint a Oxlint bez oprav prošly.
  - Chrome přes npm run preview -- --host localhost --port 14173 --strictPort – Dashboard → Knihy → zpět → vpřed zachoval layout. Přímý odkaz na /books/invalid i reload bez cache otevřely Drawer. Escape a reload katalogu zachovaly v URL search (Čapek & syn), page, pageSize, sortBy a sortDirection.
  - /books/invalid/extra po reloadu zobrazilo samostatnou 404 s funkčním odkazem na katalog. Síťové požadavky potvrdily oddělené načítání DashboardView, BooksView, BookDetailDrawer a NotFoundView. Živý detail platné knihy a Apache fallback čekají na integraci.

### Souhrn vlny 2 – dokončeno 9/9

- **2.1** Centrální registr názvů a cest.
- **2.2** Typované parametry s povinným ID detailu.
- **2.3** Navigační cíle a query katalogu pro RouterLink, push a replace.
- **2.4** Dynamické importy všech stránek.
- **2.5** Společný AppLayout s RouterView.
- **2.6** Dashboard a katalog s vlastními Pinia stores.
- **2.7** Zachování instance katalogu, dat a pozice při otevření detailu.
- **2.8** Samostatná 404 stránky a chyba chybějící knihy v Draweru.
- **2.9** Ověření historie, přímých odkazů, reloadu a lazy loadingu v Chromu.

## Vlna 3 – Vzhled, layout a responzivita · P0/P1

- [ ] 3.1 Potvrdit konkrétní odstín primární barvy, font a mobilní navigaci.
- [ ] 3.2 Nastavit světlý preset Aura a napojit motiv na společné barvy.
- [ ] 3.3 Vytvořit styles/abstracts/_colors.scss, odvodit hover a active, doplnit typografii, mezery a CSS proměnné.
- [ ] 3.4 Zavést mobile-first breakpoint mapu xs–xxl, mixiny a CSS proměnné dle UX_DESIGN.
- [ ] 3.5 LayoutStore inicializovat měřením, přidat jeden ResizeObserver a cleanup.
- [ ] 3.6 Zavést v-breakpoint, ověřit hranice a odpojení watcherů.
- [ ] 3.7 Vytvořit header, navigaci a prostor pro přihlášení či avatar.
- [ ] 3.8 Lokalizovat PrimeVue, tooltipy, aria popisky a stavy přes i18n.
- [ ] 3.9 Sjednotit Toast, ConfirmDialog a pravidla pro chyby u polí.
- [ ] 3.10 Ověřit kontrast, focus, ovládání klávesnicí, mobil a desktop.

## Vlna 4 – API a Dashboard · P0

- [ ] 4.1 Ověřit přes Valibot HTTP(S) origin dle F-09 (schéma, host a volitelný port bez cesty, přihlašovacích údajů, query a fragmentu). Ověřit složení URL bez zdvojení /api, CORS a credentials z portů 5173 a 10000 proti API na 8080.
- [ ] 4.2 Založit společnou třídu Api s Axios instancí, služby bez přímé vazby na UI.
- [ ] 4.3 Přidat typované operace a RequestOptions podle skutečného použití.
- [ ] 4.4 Zavést Valibot schémata odpovědí a mapování API chyb včetně neznámého kódu a neplatné odpovědi.
- [ ] 4.5 Podporovat AbortSignal a timeout, rozlišit zrušení od síťové chyby.
- [ ] 4.6 Přidat statistics.service.ts a schéma GET /api/statistics.
- [ ] 4.7 V DashboardStore načíst totalBooks, zobrazit načítání, chybu a odkaz na katalog i při selhání. Nezaměnit chybu za nulu.
- [ ] 4.8 Načíst GET /api/capabilities a limity importu.
- [ ] 4.9 Ověřit první průchod proti reálnému backendu včetně výpadku.
- [ ] 4.10 Připravit úzce zaměřený helper pro záznam access tokenu a expirace dle D-39.

## Vlna 5 – Veřejný katalog · P0/P1

- [ ] 5.1 Ověřit skutečné OpenAPI a parametry seznamu.
- [ ] 5.2 Definovat Valibot schémata položky, stránky a parametrů.
- [ ] 5.3 Přidat metodu GET /api/books v books.service.ts.
- [ ] 5.4 Normalizovat URL query search, page, pageSize, sortBy a sortDirection.
- [ ] 5.5 V BooksStore řídit načítání, výsledky, chyby a životní cyklus požadavků podle query.
- [ ] 5.6 Zapojit PrimeVue DataTable v lazy režimu s názvem, autorem a rokem.
- [ ] 5.7 Stránkovat na serveru, výchozí velikost 10, maximum dle API.
- [ ] 5.8 Řadit na serveru, při změně řazení, filtru či velikosti vrátit první stránku.
- [ ] 5.9 Smart Search s debounce 300 ms, při psaní používat replace.
- [ ] 5.10 Rušit staré požadavky a ignorovat opožděné odpovědi.
- [ ] 5.11 Rozlišit načítání, prázdný katalog, žádné shody a chybu s opakováním.
- [ ] 5.12 Ověřit mobil, klávesnici, rychlé psaní, sdílený odkaz a historii.

## Vlna 6 – Detail a tisk · P0

- [ ] 6.1 Přidat schéma detailu a GET /api/books/{id}.
- [ ] 6.2 Navázat vybranou knihu na ID z routy a načítat ji v BooksStore.
- [ ] 6.3 Otevírat zprava overlay Drawer bez posunu a nového načtení tabulky.
- [ ] 6.4 Zobrazit detail, anotaci vždy jako prostý text.
- [ ] 6.5 Zobrazit číselné hodnocení, půlhvězdy a nehodnocený stav null.
- [ ] 6.6 Ošetřit 404, změnu ID za běhu, chybu a zrušení požadavku.
- [ ] 6.7 Ověřit Escape, backdrop, focus, Back/Forward a zavření přímého odkazu do katalogu se stejnou query.
- [ ] 6.8 Přidat GET /api/books/print se sdíleným filtrem a řazením bez stránkování.
- [ ] 6.9 Po načtení a vykreslení tisknout přes window.print a tiskové SCSS bez ovládacích prvků.
- [ ] 6.10 Ověřit vícestránkový výsledek, prázdná data a chybu bez tisku zastaralých dat.

## Vlna 7 – Autentizace a relace · P0

- [ ] 7.1 Porovnat D-36 ve znění D-39, SECURITY a aktuální OpenAPI.
- [ ] 7.2 Definovat Auth DTO a služby login, me, refresh a logout.
- [ ] 7.3 AuthStore rozliší inicializaci, anonymní a přihlášený stav, síťovou chybu řešit zvlášť.
- [ ] 7.4 Nastavit credentials, kontrolu cíle požadavků a X-CSRF-Protection dle API.
- [ ] 7.5 Login Dialog s LocalData, obecným hlášením a ochranou proti dvojímu odeslání.
- [ ] 7.6 Ověřit identitu přes /api/auth/me, admin UI zpřístupnit až po ověření.
- [ ] 7.7 Avatar, menu, logout, vyčištění admin stavu při zachování katalogu. Ošetřit 409 i nepotvrzený logout.
- [ ] 7.8 Bearer posílat jen na určené chráněné endpointy vlastního API.
- [ ] 7.9 Refresh přes HttpOnly cookie, spočítat absolutní expiraci z expiresIn a nahradit celý záznam.
- [ ] 7.10 Sdílet jednu probíhající refresh promise uvnitř záložky.
- [ ] 7.11 401 řešit nejvýše jedním bezpečným opakováním ve stejné relaci, bez retry při 403, ztraceném refreshi nebo timeoutu zápisu.
- [ ] 7.12 Při F5 ověřit uložený access přes me bez rotace. Prověřit chybějící, poškozené, expirované a nedostupné úložiště.
- [ ] 7.13 Web Lock library-auth přes login, refresh a logout včetně publikace stavu. Pod zámkem znovu načíst stav.
- [ ] 7.14 Aktualizovat vlastní Pinia přímo a ostatní záložky přes storage. Odmítnout zastaralé odpovědi po odhlášení.
- [ ] 7.15 Ověřit expiraci, výpadek při startu, souběh logoutu s obnovou a fallback bez Web Locks.
- [ ] 7.16 Otestovat dvě záložky, současné 401, F5, změnu identity, cookies a absenci citlivých logů.

## Vlna 8 – Správa knih a import · 8.1–8.13 P0, 8.14–8.20 P1

- [ ] 8.1 Zobrazit admin akce podle ověřené identity.
- [ ] 8.2 Definovat schémata vytvoření a aktualizace podle serveru.
- [ ] 8.3 Sdílený BookForm s LocalData, inicializace prázdného i existujícího záznamu.
- [ ] 8.4 Validovat vstup, ošetřit volitelná pole, rating null či 0,5–5 po půlbodech, přeložit chyby.
- [ ] 8.5 Odeslat validovaný výstup přes POST /api/books, blokovat dvojí submit.
- [ ] 8.6 Mapovat duplicitu a serverové chyby na pole, zachovat rozepsaná data.
- [ ] 8.7 Obnovit katalog bez ztráty filtru, chránit neuložené změny při zavření i navigaci. Logout má přednost.
- [ ] 8.8 Import Dialog s výběrem books.json.
- [ ] 8.9 Zobrazit limity z capabilities a zkontrolovat soubor.
- [ ] 8.10 Odeslat FormData přes POST /api/books/import podle D-37.
- [ ] 8.11 Zobrazit počty importovaných, duplicitních a neplatných knih.
- [ ] 8.12 Vypsat důvody chybných záznamů s pořadím od jedné.
- [ ] 8.13 Ověřit smíšený import a obnovení katalogu a statistik.
- [ ] 8.14 Přepnout detail ikonou tužky na editaci bez změny URL.
- [ ] 8.15 Naplnit BookForm kopií dat, podporovat zrušení změn.
- [ ] 8.16 Uložit přes PUT /api/books/{id} a obnovit detail.
- [ ] 8.17 Potvrdit smazání přes ConfirmDialog.
- [ ] 8.18 Provést DELETE /api/books/{id} a zpracovat 204.
- [ ] 8.19 Zavřít smazaný detail, upravit prázdnou poslední stránku, obnovit data a statistiky.
- [ ] 8.20 Ověřit celé workflow včetně expirace během práce.

## Vlna 9 – Optimalizace a společný balíček · P0/P1

- [ ] 9.1 Změřit produkční JS a CSS včetně gzip.
- [ ] 9.2 Analyzovat závislosti, duplicity a chunky nástrojem kompatibilním s Vite.
- [ ] 9.3 Ověřit individuální importy PrimeVue a odstranění nepoužitých komponent.
- [ ] 9.4 Zkontrolovat skutečné síťové požadavky pro Dashboard, Books a detail.
- [ ] 9.5 Podle měření odložit Drawer, login, formulář a import do okamžiku použití.
- [ ] 9.6 Upravit rozdělení chunků jen při měřitelném přínosu.
- [ ] 9.7 Prověřit CSS, ikony, fonty a nevyužité assets. Zachovat předepsaná licenční a autorská oznámení MIT v distribuci.
- [ ] 9.8 Ověřit produkční sestavení přes preview.
- [ ] 9.9 Integrovat npm ci a build do multi-stage Docker buildu serveru, dist do Apache bez Node runtime.
- [ ] 9.10 Ověřit SPA fallback mimo /api, cache indexu a verzovaných assets, CSP kompatibilní s PrimeVue. Pro /config.js zakázat dlouhodobou cache, ověřit výměnu souboru v Dockeru a změnu po F5 bez rebuildu.
- [ ] 9.11 Prověřit výsledný image, společný origin, přímé odkazy a F5.

## Vlna 10 – Integrace, dokumentace a vydání · P0

- [ ] 10.1 Porovnat aplikaci s požadavky a zaznamenat mezery.
- [ ] 10.2 Projít veřejný katalog, detail, tisk a výpadek API.
- [ ] 10.3 Projít login, administraci, import, logout a souběhy.
- [ ] 10.4 Ověřit mobil, klávesnici, focus a čitelnost.
- [ ] 10.5 Otestovat XSS v názvu, autorovi a anotaci včetně importu a tisku, prověřit CSP, logy a úložiště.
- [ ] 10.6 Dokončit type-check, lint, testy, build, audit a kontrolu diffu.
- [ ] 10.7 Dokončit anglické README včetně struktury, polí config.js, jejich výchozích hodnot, postupu změny v Dockeru, příkazů, omezení a troubleshooting.
- [ ] 10.8 Ověřit lokální start přes Vite s backendem v Dockeru.
- [ ] 10.9 Ověřit postup ve WebStormu a PhpStormu včetně portů a pořadí startu.
- [ ] 10.10 Ověřit plný Docker setup z čistých klonů obou repozitářů.
- [ ] 10.11 Sladit obě README, odkazy, revize, společná rozhodnutí a skutečný stav.
- [ ] 10.12 Finální review, známá omezení a podklady k předání.

## Vlna 11 – Volitelná rozšíření · P2

- [ ] 11.1 Export JSON po podpoře backendem a test zpětného importu.
- [ ] 11.2 Rozšířit Vitest testy store, schémat a komponent.
- [ ] 11.3 Playwright pro klíčové scénáře a více záložek.
- [ ] 11.4 Storybook pouze pro vlastní komponenty jako dev nástroj.
- [ ] 11.5 CI pro build, testy a audit.
- [ ] 11.6 Další UX úpravy podle výsledků testování.
