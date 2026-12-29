import { beforeEach, describe, expect, it } from 'vitest'
import { storeysOf, useViewer } from './store'

const state = () => useViewer.getState()
const storey = (name: string) => storeysOf(state().models).find((item) => item.name === name)!.id

beforeEach(() => {
  useViewer.setState(useViewer.getInitialState(), true)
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
  it('makes sections in 3D only, and keeps them when the tool closes', () => {
    state().setStorey(storey('02 - Floor'))
    state().setTool('section')
    expect(state().storeyId).toBeNull()
    state().addSection('a')
    state().addSection('b')
    state().setStorey(storey('Roof'))
    expect(state()).toMatchObject({ tool: null, sections: ['a', 'b'], activeSection: 'b' })
  })

  it('hides the sections, and shows them again to move them', () => {
    state().setTool('section')
    state().addSection('a')
    state().toggleSections()
    expect(state()).toMatchObject({ areSectionsHidden: true, tool: null, sections: ['a'] })
    state().setTool('section')
    expect(state().areSectionsHidden).toBe(false)
  })

  it('activates another section when the active one is deleted', () => {
    state().addSection('a')
    state().addSection('b')
    state().removeSection('b')
    expect(state()).toMatchObject({ sections: ['a'], activeSection: 'a' })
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

describe('panel', () => {
  const wall = { modelId: 'school-architecture', localId: 1 }

  it('opens the properties of what is chosen in the model, but not from the tree', () => {
    state().toggleTab('tree')
    state().selectFromTree(wall, storey('02 - Floor'))
    expect(state()).toMatchObject({ tab: 'tree', storeyId: null })
    state().select(wall)
    expect(state().tab).toBe('properties')
  })

  it('clears what was chosen in the tree when it is chosen again', () => {
    state().select(wall)
    state().selectFromTree({ ...wall }, storey('02 - Floor'))
    expect(state()).toMatchObject({ selection: wall, fromTree: true })
    state().selectFromTree({ ...wall }, storey('02 - Floor'))
    expect(state()).toMatchObject({ selection: null, fromTree: false })
  })

  it('clears the selection when it is hidden, and keeps it when it is isolated', () => {
    state().select(wall)
    state().isolate([wall])
    expect(state().selection).toEqual(wall)
    state().hide([wall])
    expect(state().selection).toBeNull()
  })

  it('opens the menu of the model without changing the panel', () => {
    state().toggleTab('tree')
    state().openModelMenu({ x: 1, y: 2 }, null)
    expect(state().menu.isOpen).toBe(false)
    state().openModelMenu({ x: 1, y: 2 }, wall)
    expect(state()).toMatchObject({ tab: 'tree', selection: wall, menu: { isOpen: true, refs: [wall] } })
  })

  it('never colours a wireframe', () => {
    state().setStyle('wireframe')
    state().setColorBy('material')
    expect(state()).toMatchObject({ style: 'shaded', colorBy: 'material' })
    state().setStyle('wireframe')
    expect(state().colorBy).toBeNull()
  })

  it('returns to 3D when a style is chosen in a plan', () => {
    state().setStorey(storey('Roof'))
    state().setStyle('wireframe')
    expect(state()).toMatchObject({ storeyId: null, style: 'wireframe' })
  })

  it('changes tab, and closes with the one that is open', () => {
    state().toggleTab('models')
    expect(state()).toMatchObject({ tab: 'models', isPanelOpen: true })
    state().toggleTab('models')
    expect(state().isPanelOpen).toBe(false)
    state().toggleTab('tree')
    expect(state()).toMatchObject({ tab: 'tree', isPanelOpen: true })
  })

  it('goes to the plan of the element when seeing plans', () => {
    state().setStorey(storey('Roof'))
    state().selectFromTree(wall, storey('02 - Floor'))
    expect(state().storeyId).toBe(storey('02 - Floor'))
  })
})
