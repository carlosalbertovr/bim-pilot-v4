import { describe, expect, it } from 'vitest'
import { packIds, readLink, unpackIds, writeLink, type SharedView } from './link'

const view: SharedView = {
  version: '3ca63cb5',
  models: [0, 1],
  storey: 2,
  camera: { center: [1.5, -2.25, 30], height: 40.125, aspect: 1.6, polar: 0.9, azimuth: -2.356 },
  isOrthographic: true,
  style: 'hiddenLine',
  colorBy: 'material',
  element: { model: 1, localId: 182328, fromTree: true },
  isolated: { 0: 'A-_4', 1: '' },
  hidden: { 0: 'gQ' },
  sections: [
    { normal: [0, -1, 0], point: [4, 6.5, -3] },
    { normal: [1, 0, 0], point: [10, 0, 0] },
  ],
  areSectionsHidden: true,
}

describe('link', () => {
  it('opens the same view it was made from', () => {
    expect(readLink(`#${writeLink(view)}`)).toEqual(view)
    const plain: SharedView = {
      ...view, storey: null, isOrthographic: false, style: 'shaded', colorBy: null,
      element: null, isolated: null, hidden: {}, sections: [], areSectionsHidden: false,
    }
    expect(readLink(writeLink(plain))).toEqual(plain)
  })

  it('ignores what is not a link or makes no sense', () => {
    expect(readLink('')).toBeNull()
    expect(readLink('#section')).toBeNull()
    expect(readLink('#v=1&c=1_2_x')).toBeNull()
    const camera = 'v=1&c=1_2_3_40_1.6_0.9_0'
    expect(readLink(camera)?.models).toEqual([0])
    expect(readLink(`${camera}&m=`)?.models).toEqual([])
    const broken = readLink(`${writeLink(view)}`.replace('hiddenLine', 'neon').replace('p=material', 'p=x'))!
    expect(broken).toMatchObject({ style: 'shaded', colorBy: null, storey: 2 })
  })

  it('packs thousands of elements in a short text', () => {
    const all = Array.from({ length: 5500 }, (_, i) => i * 7 + 3)
    const some = new Set(all.filter((id) => id % 3 === 0))
    const text = packIds(some, all)
    expect(text.length).toBeLessThan(950)
    expect(text).toMatch(/^[\w-]*$/)
    expect(unpackIds(text, all)).toEqual(some)
    expect(unpackIds(packIds(new Set(), all), all).size).toBe(0)
    expect(unpackIds('%', all).size).toBe(0)

    const block = new Set(all.slice(100, 4000))
    expect(packIds(block, all)).toBe('2s.30c')
    expect(unpackIds('2s.30c', all)).toEqual(block)
    expect(unpackIds(packIds(new Set(all), all), all).size).toBe(all.length)
  })
})
