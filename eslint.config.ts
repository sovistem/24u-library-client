import { globalIgnores } from 'eslint/config';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import pluginVue from 'eslint-plugin-vue';
import pluginVitest from '@vitest/eslint-plugin';
import pluginOxlint from 'eslint-plugin-oxlint';
import skipFormatting from 'eslint-config-prettier/flat';

// To allow more languages other than `ts` in `.vue` files, uncomment the following lines:
// import { configureVueProject } from '@vue/eslint-config-typescript'
// configureVueProject({ scriptLangs: ['ts', 'tsx'] })
// More info at https://github.com/vuejs/eslint-config-typescript/#advanced-setup

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**']),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/*'],
  },

  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),

  skipFormatting,
  {
    name: 'app/vue-attributes',
    files: ['**/*.vue'],
    rules: {
      'vue/max-attributes-per-line': ['warn', { singleline: 1, multiline: 1 }],
      'vue/first-attribute-linebreak': ['warn', { singleline: 'ignore', multiline: 'below' }],
      'vue/html-closing-bracket-newline': ['warn', { singleline: 'never', multiline: 'always' }],
      'vue/html-indent': ['warn', 2],
    },
  },

  {
    name: 'app/code-style',
    files: ['**/*.{vue,ts,mts,tsx}'],
    rules: {
      // Every if/else/loop body in braces, so early returns sit on their own line.
      curly: ['error', 'all'],
      'no-console': 'error',
      // `any` switches type checking off; use `unknown` and narrow it.
      '@typescript-eslint/no-explicit-any': 'error',
      // Assertions (`as`, `<T>x`) hide type errors. Narrow with guards or valibot instead;
      // `as const` stays allowed. A truly unavoidable one needs a disable comment with a reason.
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      // A blank line before returns and after blocks keeps the logical steps visible.
      'padding-line-between-statements': [
        'warn',
        { blankLine: 'always', prev: '*', next: 'return' },
        { blankLine: 'always', prev: 'block-like', next: '*' },
      ],
    },
  },

  {
    name: 'app/vue-templates',
    files: ['**/*.vue'],
    rules: {
      // Single-word names (Button, Dialog, Textarea…) would collide with native elements in kebab-case.
      'vue/component-name-in-template-casing': [
        'warn',
        'kebab-case',
        { registeredComponentsOnly: false, ignores: ['/^[A-Z][a-z0-9]*$/'] },
      ],
    },
  },
);
