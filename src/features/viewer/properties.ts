import type { ItemData } from '@thatopen/fragments'
import { kindOf, type ElementKind } from './elementKinds.ts'

export type PropertyValue = string | number | boolean

export interface PropertyGroup {
  name: string
  properties: { name: string; value: PropertyValue }[]
}

export interface ElementProperties {
  kind: ElementKind
  category: string
  /** Name as authored, without the family prefix and trailing tag that Revit adds. */
  type: string
  storey: string | null
  isExternal: boolean | null
  loadBearing: boolean | null
  sets: PropertyGroup[]
  materials: string[]
  identification: PropertyGroup['properties']
}

function read(item: ItemData, name: string): PropertyValue | null {
  const field = item[name]
  if (!field || Array.isArray(field)) return null
  const { value } = field
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? value
    : null
}

function related(item: ItemData, name: string): ItemData[] {
  const field = item[name]
  return Array.isArray(field) ? field : []
}

const text = (value: PropertyValue | null) => (value === null ? '' : String(value).trim())

/** "Muro básico:Interior - 138mm:157694" -> "Interior - 138mm" */
function cleanName(name: string, tag: string) {
  let parts = name.split(':')
  if (parts.length > 1 && parts.at(-1) === tag) parts = parts.slice(0, -1)
  return (parts.length > 1 ? parts.slice(1) : parts).join(':').trim()
}

const QUANTITY_VALUES = ['LengthValue', 'AreaValue', 'VolumeValue', 'CountValue', 'WeightValue', 'TimeValue']

function readSet(set: ItemData): PropertyGroup {
  const properties: PropertyGroup['properties'] = []
  for (const property of [...related(set, 'HasProperties'), ...related(set, 'Quantities')]) {
    const names = ['NominalValue', ...QUANTITY_VALUES]
    const value = names.map((name) => read(property, name)).find((v) => v !== null && v !== '')
    if (value !== undefined && value !== null) properties.push({ name: text(read(property, 'Name')), value })
  }
  return { name: text(read(set, 'Name')), properties }
}

/** Materials hang from the element at different depths depending on how they were assigned. */
function readMaterials(items: ItemData[], depth = 0): string[] {
  if (depth > 4) return []
  return items.flatMap((item) => {
    const nested = ['ForLayerSet', 'MaterialLayers', 'Material', 'Materials'].flatMap((name) =>
      readMaterials(related(item, name), depth + 1),
    )
    if (nested.length) return nested
    const category = text(read(item, '_category'))
    if (category === 'IFCMATERIAL') return [text(read(item, 'Name'))]
    if (category === 'IFCMATERIALLAYERSET') return [cleanName(text(read(item, 'LayerSetName')), '')]
    return []
  })
}

export function parseProperties(item: ItemData): ElementProperties {
  const category = text(read(item, '_category'))
  const tag = text(read(item, 'Tag'))
  const sets = related(item, 'IsDefinedBy')
    .map(readSet)
    .filter((set) => set.properties.length > 0)
    .sort((a, b) => Number(b.name.endsWith('Common')) - Number(a.name.endsWith('Common')))
  const flag = (name: string) => {
    for (const { properties } of sets) {
      const value = properties.find((property) => property.name === name)?.value
      if (typeof value === 'boolean') return value
    }
    return null
  }
  const storey = related(item, 'ContainedInStructure').find(
    (place) => read(place, '_category') === 'IFCBUILDINGSTOREY',
  )

  return {
    kind: kindOf(category),
    category,
    type: cleanName(text(read(item, 'Name')), tag),
    storey: storey ? text(read(storey, 'Name')) : null,
    isExternal: flag('IsExternal'),
    loadBearing: flag('LoadBearing'),
    sets,
    materials: [...new Set(readMaterials(related(item, 'HasAssociations')).filter(Boolean))],
    identification: [
      { name: 'IfcClass', value: category },
      { name: 'Name', value: text(read(item, 'Name')) },
      { name: 'GlobalId', value: text(read(item, '_guid')) },
      { name: 'Tag', value: tag },
    ].filter(({ value }) => value !== ''),
  }
}

/** Plain text for the clipboard, with the IFC names. */
export function propertiesToText({ identification, sets, materials }: ElementProperties) {
  const lines = identification.map(({ name, value }) => `${name}: ${value}`)
  for (const material of materials) lines.push(`Material: ${material}`)
  for (const set of sets) {
    lines.push('', set.name, ...set.properties.map(({ name, value }) => `  ${name}: ${value}`))
  }
  return lines.join('\n')
}
