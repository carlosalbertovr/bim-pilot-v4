/** Plain-language groups for IFC categories, in the order they are listed. */
export const ELEMENT_KINDS = {
  wall: ['IFCWALL', 'IFCWALLSTANDARDCASE'],
  column: ['IFCCOLUMN'],
  beam: ['IFCBEAM'],
  slab: ['IFCSLAB'],
  curtainWall: ['IFCCURTAINWALL'],
  door: ['IFCDOOR'],
  window: ['IFCWINDOW'],
  panel: ['IFCPLATE', 'IFCMEMBER'],
  stair: ['IFCSTAIR'],
  railing: ['IFCRAILING'],
  roof: ['IFCROOF'],
  covering: ['IFCCOVERING'],
  furniture: ['IFCFURNISHINGELEMENT'],
  fixture: ['IFCFLOWTERMINAL'],
} as const

export type ElementKind = keyof typeof ELEMENT_KINDS | 'other'

const kinds = Object.keys(ELEMENT_KINDS) as Exclude<ElementKind, 'other'>[]

export const KIND_ORDER: ElementKind[] = [...kinds, 'other']

export function kindOf(category: string): ElementKind {
  if (category === 'IFCSTAIRFLIGHT') return 'stair'
  return kinds.find((kind) => (ELEMENT_KINDS[kind] as readonly string[]).includes(category)) ?? 'other'
}
