import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALL_VISIBLE, hide, isolate } from '@/engine/visibility'
import { projects } from '@/features/catalog/projects'
import { readElements } from './elementList'
import { GROUPINGS, quantityRows, toCsv, totalOf } from './quantities'
import { mergeStoreys } from './storeys'

const { models } = projects[0]
const storeys = mergeStoreys(models).map(({ id }) => id)
const [architecture, structure] = models.map((model) =>
  readElements(model, JSON.parse(readFileSync(`public${model.elementsUrl}`, 'utf8'))),
)
const rowsOf = (elements: typeof architecture, grouping: (typeof GROUPINGS)[number], visibility = ALL_VISIBLE) =>
  quantityRows(grouping, elements, visibility, storeys)

describe('quantities', () => {
  it('match those written in the IFC of the structure', () => {
    // Volumen and Area of its property sets, added up. Round shapes are drawn with flat sides.
    const slabs = rowsOf(structure, 'kind').find(({ value }) => value === 'slab')!
    expect(slabs.count).toBe(299)
    expect(Math.abs(slabs.area! / 6762.3 - 1)).toBeLessThan(0.01)
    const roof = rowsOf(architecture, 'type').find(({ value }) => /Tapered Insulation/.test(value!))!
    expect(roof.area).toBeCloseTo(1592.3, 0)
  })

  it.each(GROUPINGS)('add up to the same by %s', (grouping) => {
    const total = totalOf(rowsOf(architecture, grouping))
    const byKind = totalOf(rowsOf(architecture, 'kind'))
    expect(total.count).toBe(architecture.length)
    expect(total.volume).toBeCloseTo(byKind.volume, 3)
  })

  it('do not count the panels of a curtain wall twice', () => {
    const rows = rowsOf(architecture, 'kind')
    expect(rows.find(({ value }) => value === 'curtainWall')).toMatchObject({ count: 34, volume: null, area: null })
    expect(rows.find(({ value }) => value === 'stair')!.volume).toBeGreaterThan(0)
  })

  it('leave out what is hidden', () => {
    const walls = architecture.filter(({ kind }) => kind === 'wall').map(({ ref }) => ref)
    const hidden = rowsOf(architecture, 'kind', hide(ALL_VISIBLE, walls))
    expect(hidden.some(({ value }) => value === 'wall')).toBe(false)
    const isolated = rowsOf(architecture, 'kind', isolate(walls, [models[0].id]))
    expect(isolated.map(({ value }) => value)).toEqual(['wall'])
  })
})

describe('CSV', () => {
  it('follows the language and quotes what needs it', () => {
    const table = [['Tipo', 'm³'], ['Muro 12"; doble', 1234.5], ['A, B', null]]
    expect(toCsv(table, 'es')).toBe('Tipo;m³\r\n"Muro 12""; doble";1234,5\r\n"A, B";\r\n')
    expect(toCsv(table, 'en')).toBe('Tipo,m³\r\n"Muro 12""; doble",1234.5\r\n"A, B",\r\n')
  })
})
