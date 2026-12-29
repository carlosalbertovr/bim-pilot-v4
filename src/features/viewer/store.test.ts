import { beforeEach, describe, expect, it } from 'vitest'
import { storeysOf, useViewer } from './store'

const state = () => useViewer.getState()
const storey = (name: string) => storeysOf(state().models).find((item) => item.name === name)!.id

beforeEach(() => {
  useViewer.setState(useViewer.getInitialState(), true)
  useViewer.setState({ bounds: { x: 72.8, z: 54.3, y: [-1.2, 12] } })
})

describe('measuring', () => {
  it('finishes a length with its second point and an area when asked', () => {
    state().setTool('measure')
    state().addPoint([0, 0, 0])
    state().addPoint([0, 0, 0])
    expect(state().draft).toHaveLength(1)
    state().addPoint([3, 0, 0])
    expect(state().draft).toHaveLength(0)
    expect(state().measurements).toMatchObject([{ kind: 'length', number: 1, storeyId: null }])

    state().setMeasureKind('area')
    state().addPoint([0, 0, 0])
    state().addPoint([1, 0, 0])
    state().finishArea()
    expect(state().measurements).toHaveLength(1)
    state().addPoint([1, 0, 1])
    state().finishArea()
    expect(state().measurements[1]).toMatchObject({ kind: 'area', number: 1 })
  })

  it('drops the unfinished measurement when changing storey', () => {
    state().setTool('measure')
    state().addPoint([0, 0, 0])
    state().setStorey(storey('02 - Floor'))
    expect(state().draft).toHaveLength(0)
    expect(state().tool).toBe('measure')
  })
})

describe('tools', () => {
  it('cuts the building on opening and keeps the cut on closing', () => {
    state().setTool('cut')
    expect(state().cut?.direction).toBe('longitudinal')
    state().setTool(null)
    expect(state().cut).not.toBeNull()
    state().removeCut()
    expect(state().cut).toBeNull()
  })

  it('does not cut the building from a storey, and closes where nothing can be cut', () => {
    state().setStorey(storey('02 - Floor'))
    state().setTool('cut')
    expect(state().cut).toBeNull()
    state().setStorey(storey('Roof'))
    expect(state().tool).toBeNull()
  })

  it('goes back one step at a time', () => {
    state().setTool('measure')
    state().addPoint([0, 0, 0])
    state().goBack()
    expect(state()).toMatchObject({ draft: [], tool: 'measure' })
    state().goBack()
    expect(state().tool).toBeNull()
  })
})
