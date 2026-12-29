import { create } from 'zustand'
import { POINTS_NEEDED, type MeasureKind, type Point } from '@/engine/measure'
import type { Bounds, ElementRef } from '@/engine/Viewer'
import { projects } from '@/features/catalog/projects'
import { newCut, type BuildingCut, type CutDirection } from './cuts'
import { PAGE } from './treeRows'
import type { ElementProperties } from './properties'
import { mergeStoreys } from './storeys'

export type ModelStatus = 'off' | 'loading' | 'on' | 'error'
export type StoreyMode = 'plan' | 'open'
export type Tool = 'measure' | 'cut'

export interface Measurement {
  id: string
  kind: MeasureKind
  number: number
  points: Point[]
  /** Where it was taken. It is only shown there. */
  storeyId: string | null
}

export const project = projects[0]
/** Loaded on arrival. The others wait until the visitor turns them on. */
export const mainModel = project.models[0]

interface ViewerStore {
  status: 'loading' | 'ready' | 'error'
  progress: number
  /** Changes to start the engine again after an error. */
  attempt: number
  models: Record<string, ModelStatus>
  storeyId: string | null
  mode: StoreyMode
  selection: ElementRef | null
  /** null while the selected element is being read. */
  properties: ElementProperties | null
  /** Chosen in the tree, so the camera has to go and find it. */
  fromTree: boolean
  tree: {
    query: string
    /** Groups the visitor opened or closed. */
    open: Record<string, boolean>
    /** Elements shown in long groups. */
    limits: Record<string, number>
    /** Row of the last element chosen, to return to it. */
    last: string | null
  }
  tool: Tool | null
  /** Known once the building has loaded. */
  bounds: Bounds | null
  /** Section of the whole building. It stays when the tool closes. */
  cut: BuildingCut | null
  /** Section heights the visitor changed, in metres above each floor. */
  cutHeights: Record<string, number>
  measureKind: MeasureKind
  measurements: Measurement[]
  /** Points of the measurement being taken. */
  draft: Point[]
  setStorey: (id: string | null) => void
  setMode: (mode: StoreyMode) => void
  setModelStatus: (id: string, status: ModelStatus) => void
  select: (selection: ElementRef | null) => void
  selectFromTree: (selection: ElementRef, storeyId: string) => void
  setQuery: (query: string) => void
  toggleNode: (key: string, open: boolean) => void
  showMore: (key: string) => void
  forgetLast: () => void
  setTool: (tool: Tool | null) => void
  setCutDirection: (direction: CutDirection) => void
  changeCut: (change: Partial<BuildingCut>) => void
  removeCut: () => void
  /** null returns to the usual height. */
  setCutHeight: (storeyId: string, height: number | null) => void
  setMeasureKind: (kind: MeasureKind) => void
  addPoint: (point: Point) => void
  undoPoint: () => void
  finishArea: () => void
  removeMeasurement: (id: string) => void
  /** Those of the current view. */
  clearMeasurements: () => void
  /** Escape: leaves the unfinished measurement, then the tool, then the selection. */
  goBack: () => void
  retry: () => void
}

const initial = {
  status: 'loading' as const,
  progress: 0,
  models: Object.fromEntries(
    project.models.map((model) => [model.id, model === mainModel ? 'on' : 'off']),
  ) as Record<string, ModelStatus>,
  storeyId: null,
  mode: 'plan' as const,
  selection: null,
  properties: null,
  fromTree: false,
  tree: { query: '', open: {}, limits: {}, last: null },
  tool: null,
  bounds: null,
  cut: null,
  cutHeights: {},
  measureKind: 'length' as const,
  measurements: [],
  draft: [],
}

export function storeysOf(models: Record<string, ModelStatus>) {
  return mergeStoreys(project.models.filter((model) => models[model.id] === 'on'))
}

/** Adds the measurement, and leaves everything ready for the next one. */
function finish(state: ViewerStore, points: Point[]) {
  const { measureKind: kind, storeyId, measurements } = state
  const alike = measurements.filter((item) => item.kind === kind && item.storeyId === storeyId)
  const number = Math.max(0, ...alike.map((item) => item.number)) + 1
  const id = `${storeyId}/${kind}/${number}`
  return { draft: [], measurements: [...measurements, { id, kind, number, points, storeyId }] }
}

const isSamePoint = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.001

export const useViewer = create<ViewerStore>()((set, get) => ({
  ...initial,
  attempt: 0,
  // A selected element may not exist in the next view, so changing storey clears it.
  setStorey: (storeyId) =>
    set(({ models, tool, cut, bounds }) => {
      const storey = storeysOf(models).find(({ id }) => id === storeyId)
      const isCutting = tool === 'cut'
      return {
        storeyId,
        selection: null,
        properties: null,
        draft: [],
        tool: isCutting && storey && !storey.isCut ? null : tool,
        cut: isCutting && !storey && !cut && bounds ? newCut('longitudinal', bounds) : cut,
      }
    }),
  setMode: (mode) => set({ mode }),
  setModelStatus: (id, status) =>
    set((state) => {
      const models = { ...state.models, [id]: status }
      const gone = !storeysOf(models).some((storey) => storey.id === state.storeyId)
      const orphan = status !== 'on' && state.selection?.modelId === id
      return {
        models,
        ...(gone && { storeyId: null, draft: [], tool: null }),
        ...(orphan && { selection: null, properties: null }),
      }
    }),
  // The panel is shared, so choosing an element closes the tool in it.
  select: (selection) =>
    set(({ tool }) => ({ selection, properties: null, fromTree: false, tool: selection ? null : tool })),
  selectFromTree: (selection, storeyId) =>
    set(({ tree }) => ({
      selection,
      storeyId,
      properties: null,
      fromTree: true,
      tree: { ...tree, last: `${selection.modelId}/${selection.localId}` },
    })),
  setQuery: (query) => set({ tree: { query, open: {}, limits: {}, last: null } }),
  toggleNode: (key, open) =>
    set(({ tree }) => ({ tree: { ...tree, open: { ...tree.open, [key]: open } } })),
  showMore: (key) =>
    set(({ tree }) => ({
      tree: { ...tree, limits: { ...tree.limits, [key]: (tree.limits[key] ?? PAGE) + PAGE } },
    })),
  forgetLast: () => set(({ tree }) => ({ tree: { ...tree, last: null } })),
  setTool: (tool) =>
    set(({ storeyId, cut, bounds }) => ({
      tool,
      draft: [],
      ...(tool && { selection: null, properties: null }),
      ...(tool === 'cut' && !storeyId && !cut && bounds && { cut: newCut('longitudinal', bounds) }),
    })),
  setCutDirection: (direction) =>
    set(({ bounds, cut }) => ({ cut: bounds ? newCut(direction, bounds) : cut })),
  changeCut: (change) => set(({ cut }) => ({ cut: cut && { ...cut, ...change } })),
  removeCut: () => set(({ tool }) => ({ cut: null, tool: tool === 'cut' ? null : tool })),
  setCutHeight: (storeyId, height) =>
    set((state) => {
      const cutHeights = { ...state.cutHeights }
      if (height === null) delete cutHeights[storeyId]
      else cutHeights[storeyId] = height
      return { cutHeights }
    }),
  setMeasureKind: (measureKind) => set({ measureKind, draft: [] }),
  addPoint: (point) =>
    set((state) => {
      const { draft, measureKind } = state
      if (draft.some((other) => isSamePoint(other, point))) return {}
      const points = [...draft, point]
      const isComplete = measureKind !== 'area' && points.length === POINTS_NEEDED[measureKind]
      return isComplete ? finish(state, points) : { draft: points }
    }),
  undoPoint: () => set(({ draft }) => ({ draft: draft.slice(0, -1) })),
  finishArea: () =>
    set((state) => (state.draft.length >= POINTS_NEEDED.area ? finish(state, state.draft) : {})),
  removeMeasurement: (id) =>
    set(({ measurements }) => ({ measurements: measurements.filter((item) => item.id !== id) })),
  clearMeasurements: () =>
    set(({ measurements, storeyId }) => ({
      measurements: measurements.filter((item) => item.storeyId !== storeyId),
    })),
  goBack: () => {
    const { draft, tool, select } = get()
    if (draft.length) set({ draft: [] })
    else if (tool) set({ tool: null })
    else select(null)
  },
  retry: () => set((state) => ({ ...initial, attempt: state.attempt + 1 })),
}))
