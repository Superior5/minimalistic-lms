import { layerRule } from './tooling/layers.ts'
import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import skipFormatting from 'eslint-config-prettier/flat'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores([
    '**/dist/**',
    'storybook-static/**',
    '**/dist-ssr/**',
    '**/coverage/**',
    'test-results/**',
    'playwright-report/**',
    'blob-report/**',
    '.playwright-cli/**',
    '.playwright/**',
    'src/shared/api/openapi.d.ts',
  ]),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,
  {
    files: ['src/**/*.{ts,vue,tsx,mts}'],
    plugins: { hikma: { rules: { layers: layerRule } } },
    rules: { 'hikma/layers': 'error' },
  },

  skipFormatting,
)
