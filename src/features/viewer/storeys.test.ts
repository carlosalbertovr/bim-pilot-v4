import { describe, expect, it } from 'vitest'
import { projects } from '@/features/catalog/projects'
import { mergeStoreys } from './storeys'

const [architecture, structure] = projects[0].models
const names = (list: { name: string }[]) => list.map(({ name }) => name)

describe('mergeStoreys', () => {
  it('adds the structure-only storey and joins the shared ones', () => {
    const merged = mergeStoreys([architecture, structure])
    expect(names(merged)).toEqual(['Sub Level', '01 - Entry Level', '02 - Floor', '03 - Floor', 'Roof', 'Parapet'])
    const second = merged.find(({ name }) => name === '02 - Floor')!
    expect(second.counts.IFCCOLUMN).toBe(54 + 63)
    expect(second.counts.IFCDOOR).toBe(31)
  })

  it('cuts the floors and shows roofs from above', () => {
    const cut = mergeStoreys([architecture]).filter(({ isCut }) => isCut)
    expect(names(cut)).toEqual(['01 - Entry Level', '02 - Floor', '03 - Floor'])
    expect(cut[0].height).toBeCloseTo(3.8)
  })

  it('cuts every storey when no model has doors', () => {
    expect(mergeStoreys([structure]).every(({ isCut }) => isCut)).toBe(true)
  })

  it('does not change the catalogue', () => {
    const before = JSON.stringify(architecture)
    mergeStoreys([architecture, structure])
    expect(JSON.stringify(architecture)).toBe(before)
  })
})
