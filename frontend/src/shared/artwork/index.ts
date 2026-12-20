import architecture from './architecture.svg?raw'
import botanical from './botanical-atlas.svg?raw'
import computation from './computation.svg?raw'

const artwork = { architecture, 'botanical-atlas': botanical, computation }
export type ArtworkName = keyof typeof artwork

// Keep IDs, fragment references and keyframes local to each inline copy.
export function artworkSvg(name: ArtworkName, uid: string) {
  return artwork[name].replace(/hk(?:arc|bot|cpu)-/g, (prefix) => prefix + uid + '-')
}
