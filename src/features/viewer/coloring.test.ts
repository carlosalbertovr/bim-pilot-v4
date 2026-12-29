import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SERIES } from '@/engine/appearance'
import { projects } from '@/features/catalog/projects'
import { COLOR_PROPERTIES, colorGroups, modelColors, NO_DATA, OTHER, scaleOf } from './coloring'
import { readElements } from './elementList'

const { models } = projects[0]
const lists = models.map((model) =>
  readElements(model, JSON.parse(readFileSync(`public${model.elementsUrl}`, 'utf8'))),
)
const [architecture, structure] = lists

describe('colour by property', () => {
  it.each(COLOR_PROPERTIES)('paints everything once by %s', (property) => {
    const colors = modelColors(colorGroups(property, architecture, models))
    const painted = [...colors[models[0].id].values()].flat()
    const drawn = new Set(architecture.flatMap(({ ref }) => ref.parts ?? [ref.localId]))
    expect(painted).toHaveLength(drawn.size)
    expect(new Set(painted)).toEqual(drawn)
  })

  it.each(COLOR_PROPERTIES)('keeps the colours by %s when another model is turned on', (property) => {
    const colorOf = (elements: typeof architecture) =>
      new Map(colorGroups(property, elements, models).map(({ value, color }) => [value, color]))
    const both = colorOf(lists.flat())
    for (const [value, color] of colorOf(architecture)) expect(both.get(value)).toBe(color)
    expect(scaleOf(property, models).length).toBeLessThanOrEqual(SERIES.length)
  })

  it('says which elements have no data', () => {
    const groups = colorGroups('exterior', structure, models)
    expect(groups.map(({ value }) => value)).toEqual([NO_DATA])
  })

  it('gives a colour to the materials that are seen the most', () => {
    const scale = scaleOf('material', models)
    expect(scale).toEqual(expect.arrayContaining(['Glass', 'Exterior - Insulation on Masonry']))
    expect(scale).toHaveLength(SERIES.length)
  })

  it('names the other material when there is only one', () => {
    const find = (elements: typeof structure) =>
      colorGroups('material', elements, models).find(({ value }) => value === OTHER)!
    expect(find(structure).only).toBe('Metal - Steel - 345 MPa')
    expect(find(architecture).only).toBeUndefined()
  })
})
