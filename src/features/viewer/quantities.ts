import { isVisible, type Visibility } from '@/engine/visibility'
import type { Locale } from '../../../models/catalog'
import { KIND_ORDER } from './elementKinds'
import type { ListedElement } from './elementList'

export const GROUPINGS = ['kind', 'type', 'storey', 'material', 'exterior'] as const
export type Grouping = (typeof GROUPINGS)[number]

export interface QuantityRow {
  key: string
  /** What the elements share. null when the IFC does not say. */
  value: string | null
  count: number
  /** Square metres. null where no element has a meaningful area. */
  area: number | null
  /** Cubic metres. null when it is counted in other rows, like a curtain wall made of panels. */
  volume: number | null
}

/** Adding the area of walls to that of floors means nothing, so it is only given by kind and type. */
export const hasArea = (grouping: Grouping) => grouping === 'kind' || grouping === 'type'

function valueOf(grouping: Grouping, element: ListedElement): string | null {
  switch (grouping) {
    case 'kind': return element.kind
    case 'type': return element.type
    case 'storey': return element.storeyId
    case 'material': return element.material
    case 'exterior': return element.isExternal === null ? null : String(element.isExternal)
  }
}

const add = (total: number | null, value: number | null) => (value === null ? total : (total ?? 0) + value)

/** Only what is visible is counted. `storeys` are their ids, from the lowest up. */
export function quantityRows(
  grouping: Grouping,
  elements: ListedElement[],
  visibility: Visibility,
  storeys: string[],
): QuantityRow[] {
  const rows = new Map<string, QuantityRow>()
  for (const element of elements) {
    if (!isVisible(visibility, element.ref)) continue
    const value = valueOf(grouping, element)
    // Two kinds may have a type with the same name.
    const key = grouping === 'type' ? `${element.kind}/${value}` : `${value}`
    let row = rows.get(key)
    if (!row) rows.set(key, (row = { key, value, count: 0, area: null, volume: null }))
    row.count += 1
    if (hasArea(grouping)) row.area = add(row.area, element.area)
    row.volume = add(row.volume, element.volume)
  }

  const order: Partial<Record<Grouping, string[]>> = { kind: KIND_ORDER, storey: storeys, exterior: ['true', 'false'] }
  const fixed = order[grouping]
  return [...rows.values()].sort((a, b) => {
    if (a.value === null || b.value === null) return Number(a.value === null) - Number(b.value === null)
    if (fixed) return fixed.indexOf(a.value) - fixed.indexOf(b.value)
    return (b.volume ?? 0) - (a.volume ?? 0)
  })
}

export const totalOf = (rows: QuantityRow[]) => ({
  count: rows.reduce((sum, { count }) => sum + count, 0),
  volume: rows.reduce((sum, { volume }) => sum + (volume ?? 0), 0),
})

/** Spreadsheets in Spanish expect a decimal comma, and so a semicolon between columns. */
export function toCsv(table: (string | number | null)[][], locale: Locale) {
  const separator = locale === 'es' ? ';' : ','
  const cell = (value: string | number | null) => {
    if (value === null) return ''
    if (typeof value === 'number') {
      const text = String(Number(value.toFixed(3)))
      return locale === 'es' ? text.replace('.', ',') : text
    }
    return /[",;\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
  }
  return table.map((row) => row.map(cell).join(separator)).join('\r\n') + '\r\n'
}
