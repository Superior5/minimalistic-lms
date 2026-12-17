import { ESLint } from 'eslint'
import { expect, it } from 'vitest'

const eslint = new ESLint()
const cases = [
  ['pages/common/Home', '@/modules/users', undefined],
  ['pages/common/Home', '../../modules/users/index.ts', undefined],
  ['pages/common/Home', '@/modules/users/model', 'deep'],
  ['pages/common/Home', '../../modules/users/model', 'deep'],
  ['modules/groups/model', '../users', 'sibling'],
  ['modules/groups/model', '@/modules/users', 'sibling'],
  ['shared/config/env', '../../app', 'upward'],
  ['shared/config/env', '@/pages/common/Home.vue', 'upward'],
  ['modules/users/ui/Form', '../model', undefined],
  ['modules/users/ui/Form', '@/modules/users/model', 'relative'],
  ['modules/users/ui/Form', '..', 'self'],
] as const

for (const ext of ['ts', 'vue']) {
  it.each(cases)(ext + ' %s importing %s', async (file, source, expected) => {
    const code = "import '" + source + "'"
    const [result] = await eslint.lintText(
      ext === 'ts' ? code : '<script setup lang="ts">' + code + '</script>',
      { filePath: 'src/' + file + 'Fixture.' + ext },
    )
    expect(result?.messages.map(({ ruleId, messageId }) => [ruleId, messageId])).toEqual(
      expected ? [['hikma/layers', expected]] : [],
    )
  })
}
