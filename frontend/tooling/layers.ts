import path from 'node:path'
import type { Rule } from 'eslint'

const layers = ['app', 'pages', 'modules', 'shared']
const messages = {
  upward: 'Import only from the same or a lower layer.',
  sibling: 'Compose different modules in a page.',
  deep: 'Import a module through its public index.ts.',
  relative: 'Use relative paths within a module.',
  self: 'Do not import the public index from inside its module.',
}

function violation(from: string, specifier: string) {
  const request = specifier.replace(/[?#].*$/, '')
  let target: string
  if (request.startsWith('@/')) target = request.slice(2)
  else if (request.startsWith('/src/')) target = request.slice(5)
  else if (request.startsWith('.')) target = path.join(path.dirname(from), request)
  else return

  const [sourceLayer = '', sourceModule] = from.split(path.sep)
  const [layer = '', name, ...rest] = path.normalize(target).split(path.sep).filter(Boolean)
  if (layers.indexOf(layer) < layers.indexOf(sourceLayer)) return 'upward'
  if (layer !== 'modules') return
  const publicIndex = /^(?:index(?:\.ts)?)?$/.test(rest.join('/'))
  if (sourceLayer !== 'modules') return publicIndex && name ? undefined : 'deep'
  if (name !== sourceModule) return 'sibling'
  if (publicIndex) return 'self'
  if (!request.startsWith('.')) return 'relative'
}

export const layerRule: Rule.RuleModule = {
  meta: { type: 'problem', schema: [], messages },
  create(context) {
    const from = path.relative(path.join(context.cwd, 'src'), context.filename)
    return {
      'ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration, ImportExpression'(
        node: Rule.Node,
      ) {
        if (
          !('source' in node) ||
          node.source?.type !== 'Literal' ||
          typeof node.source.value !== 'string'
        )
          return
        const messageId = violation(from, node.source.value)
        if (messageId) context.report({ node, messageId })
      },
    }
  },
}
