import { create } from 'zustand'
import { POINTS_NEEDED, type MeasureKind, type Point } from '@/engine/measure'
import type { Style } from '@/engine/appearance'
import type { ElementRef } from '@/engine/Viewer'
import { ALL_VISIBLE, hide, isEverythingVisible, isolate, isVisible, show, type Visibility } from '@/engine/visibility'
import { projects } from '@/features/catalog/projects'
import type { ColorProperty } from './coloring'
import type { Grouping } from './quantities'
import { PAGE } from './treeRows'
import type { ElementProperties } from './properties'
import { mergeStoreys } from './storeys'

export type ModelStatus = 'off' | 'loading' | 'on' | 'error'
export type Tool = 'measure' | 'section'
export type Tab = 'navigation' | 'properties' | 'tree' | 'quantities' | 'models' | 'display'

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
/** Of every model, by id, from the lowest up. */
export const storeyNames = new Map(mergeStoreys(project.models).map(({ id, name }) => [id, name]))

interface ViewerStore {
  status: 'loading' | 'ready' | 'error'
  progress: number
  /** Changes to start the engine again after an error. */
  attempt: number
  models: Record<string, ModelStatus>
  /** Storey seen as a plan. null is the 3D view. */
  storeyId: string | null
  tab: Tab
  isPanelOpen: boolean
  selection: ElementRef | null
  /** null while the selected element is being read. */
  properties: ElementProperties | null
  /** Chosen in the tree, so the camera goes to find it and the rest of the model fades. */
  fromTree: boolean
  tree: {
    query: string
    /** Groups the visitor opened or closed. */
    open: Record<string, boolean>
    /** Elements shown in long groups. */
    limits: Record<string, number>
  }
  /** What the table of quantities is grouped by. */
  grouping: Grouping
  /** What the visitor hid or isolated, in 3D and in plans. */
  visibility: Visibility
  /** Menu over some elements. When it closes it keeps its content, because it fades out. */
  menu: { isOpen: boolean; x: number; y: number; refs: ElementRef[]; row: string | null }
  tool: Tool | null
  /** How the 3D model is drawn. */
  style: Style
  /** Property that colours the 3D model. null leaves the colours of the style. */
  colorBy: ColorProperty | null
  /** The 3D view has no perspective. Plans never do. */
  isOrthographic: boolean
  grid: boolean
  /** Sections of the 3D view, in the order they were made. They stay when the tool closes. */
  sections: string[]
  /** The last one made or moved, whose buttons are shown. */
  activeSection: string | null
  areSectionsHidden: boolean
  measureKind: MeasureKind
  measurements: Measurement[]
  /** Points of the measurement being taken. */
  draft: Point[]
  setStorey: (id: string | null) => void
  /** Opens the panel on a tab, or closes it when that tab is already open. */
  toggleTab: (tab: Tab) => void
  setModelStatus: (id: string, status: ModelStatus) => void
  select: (selection: ElementRef | null) => void
  /** Choosing the same one again clears it. Leaves the visitor in the tree, and in the plan of the element if they are seeing plans. */
  selectFromTree: (selection: ElementRef, storeyId: string) => void
  hide: (refs: ElementRef[]) => void
  show: (refs: ElementRef[]) => void
  isolate: (refs: ElementRef[]) => void
  showAll: () => void
  /** `row` is the row of the tree it comes from. */
  openMenu: (at: { x: number; y: number }, refs: ElementRef[], row?: string) => void
  /** Right click in the model. Selects the element, but leaves the panel as it is. */
  openModelMenu: (at: { x: number; y: number }, element: ElementRef | null) => void
  closeMenu: () => void
  setQuery: (query: string) => void
  toggleNode: (key: string, open: boolean) => void
  showMore: (key: string) => void
  /** Opens the groups that contain an element, down to its place in the last one. */
  openPath: (path: { groups: string[]; index: number }) => void
  setTool: (tool: Tool | null) => void
  /** Returns to 3D, because plans have their own look. */
  setStyle: (style: Style) => void
  /** Also returns to 3D. A wireframe has no surfaces to colour, so the two exclude each other. */
  setColorBy: (property: ColorProperty | null) => void
  toggleProjection: () => void
  toggleGrid: () => void
  addSection: (id: string) => void
  activateSection: (id: string) => void
  removeSection: (id: string) => void
  clearSections: () => void
  toggleSections: () => void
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
  tab: 'navigation' as const,
  isPanelOpen: true,
  selection: null,
  properties: null,
  fromTree: false,
  tree: { query: '', open: {}, limits: {} },
  grouping: 'kind' as const,
  visibility: ALL_VISIBLE,
  menu: { isOpen: false, x: 0, y: 0, refs: [], row: null },
  tool: null,
  style: 'shaded' as const,
  colorBy: null,
  isOrthographic: false,
  grid: false,
  sections: [],
  activeSection: null,
  areSectionsHidden: false,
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

/** What is selected stays selected only while it can be seen. */
function look(state: ViewerStore, visibility: Visibility) {
  const isLost = state.selection !== null && !isVisible(visibility, state.selection)
  return { visibility, ...(isLost && { selection: null, properties: null, fromTree: false }) }
}

export const useViewer = create<ViewerStore>()((set, get) => ({
  ...initial,
  attempt: 0,
  // A selected element may not exist in the next view, so changing storey clears it.
  setStorey: (storeyId) =>
    set(({ tool }) => ({
      storeyId,
      selection: null,
      properties: null,
      draft: [],
      tool: storeyId && tool === 'section' ? null : tool,
    })),
  toggleTab: (tab) => set((state) => ({ tab, isPanelOpen: !state.isPanelOpen || state.tab !== tab })),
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
  select: (selection) =>
    set(({ tab }) => ({
      selection,
      properties: null,
      fromTree: false,
      tab: selection ? 'properties' : tab,
    })),
  selectFromTree: (selection, storeyId) => {
    const { selection: last, fromTree, select } = get()
    const isSame = last?.modelId === selection.modelId && last.localId === selection.localId
    if (fromTree && isSame) return select(null)
    set((state) => ({
      selection,
      properties: null,
      fromTree: true,
      ...(state.storeyId && state.storeyId !== storeyId && { storeyId, draft: [] }),
    }))
  },
  hide: (refs) => set((state) => look(state, hide(state.visibility, refs))),
  show: (refs) => set((state) => look(state, show(state.visibility, refs))),
  isolate: (refs) =>
    set((state) => {
      const on = Object.keys(state.models).filter((id) => state.models[id] === 'on')
      return look(state, isolate(refs, on))
    }),
  showAll: () => set({ visibility: ALL_VISIBLE }),
  openMenu: ({ x, y }, refs, row) => set({ menu: { isOpen: true, x, y, refs, row: row ?? null } }),
  openModelMenu: (at, element) => {
    const { selection, visibility, openMenu } = get()
    if (!element && isEverythingVisible(visibility)) return
    const isSame = selection?.modelId === element?.modelId && selection?.localId === element?.localId
    if (element && !isSame) set({ selection: element, properties: null, fromTree: false })
    openMenu(at, element ? [element] : [])
  },
  closeMenu: () => set(({ menu }) => ({ menu: { ...menu, isOpen: false } })),
  setQuery: (query) => set({ tree: { query, open: {}, limits: {} } }),
  toggleNode: (key, open) =>
    set(({ tree }) => ({ tree: { ...tree, open: { ...tree.open, [key]: open } } })),
  showMore: (key) =>
    set(({ tree }) => ({
      tree: { ...tree, limits: { ...tree.limits, [key]: (tree.limits[key] ?? PAGE) + PAGE } },
    })),
  openPath: ({ groups, index }) =>
    set(({ tree }) => {
      const open = { ...tree.open }
      for (const key of groups) open[key] = true
      const last = groups.at(-1)!
      const pages = Math.ceil((index + 1) / PAGE)
      const limits = { ...tree.limits, [last]: Math.max(tree.limits[last] ?? PAGE, pages * PAGE) }
      return { tree: { ...tree, open, limits } }
    }),
  setTool: (tool) =>
    set({
      tool,
      draft: [],
      // Sections belong to the 3D view, and they have to be seen to be moved.
      ...(tool === 'section' && { storeyId: null, areSectionsHidden: false }),
    }),
  setStyle: (style) => {
    if (get().storeyId) get().setStorey(null)
    set({ style, ...(style === 'wireframe' && { colorBy: null }) })
  },
  setColorBy: (colorBy) => {
    const { storeyId, setStorey, style } = get()
    if (storeyId) setStorey(null)
    set({ colorBy, ...(colorBy && style === 'wireframe' && { style: 'shaded' }) })
  },
  toggleProjection: () => set(({ isOrthographic }) => ({ isOrthographic: !isOrthographic })),
  toggleGrid: () => set(({ grid }) => ({ grid: !grid })),
  addSection: (id) => set(({ sections }) => ({ sections: [...sections, id], activeSection: id })),
  activateSection: (activeSection) => set({ activeSection }),
  removeSection: (id) =>
    set((state) => {
      const sections = state.sections.filter((section) => section !== id)
      const isActive = state.activeSection === id
      return {
        sections,
        activeSection: isActive ? (sections.at(-1) ?? null) : state.activeSection,
        ...(!sections.length && { areSectionsHidden: false }),
      }
    }),
  clearSections: () => set({ sections: [], activeSection: null, areSectionsHidden: false }),
  toggleSections: () =>
    set(({ areSectionsHidden, tool }) => ({
      areSectionsHidden: !areSectionsHidden,
      tool: tool === 'section' ? null : tool,
    })),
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
  retry: () => set((state) => ({ ...initial, isPanelOpen: state.isPanelOpen, attempt: state.attempt + 1 })),
}))
