import { existsSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { projects } from './projects'

const models = projects.flatMap((project) => project.models)

describe('catalogue', () => {
  it.each(models)('$id is built and matches its file', (model) => {
    const file = `public${model.url}`
    expect(existsSync(file)).toBe(true)
    expect(statSync(file).size).toBe(model.bytes)
    expect(model.elements).toBeGreaterThan(0)
  })

  it.each(models)('$id lists its storeys from bottom to top', ({ storeys }) => {
    const elevations = storeys.map((storey) => storey.elevation)
    expect(elevations.length).toBeGreaterThan(0)
    expect(elevations).toEqual([...elevations].sort((a, b) => a - b))
  })
})
