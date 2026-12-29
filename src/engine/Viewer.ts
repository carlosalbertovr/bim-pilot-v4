import * as OBC from '@thatopen/components'
import * as OBF from '@thatopen/components-front'
import { LodMode, SnappingClass, type FragmentsModel, type ItemData } from '@thatopen/fragments'
import workerUrl from '@thatopen/fragments/worker?url'
import CameraControls from 'camera-controls'
import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import {
  ACCENT,
  faded,
  GRID,
  HIDDEN,
  LAYERS,
  lookOf,
  SECTION,
  SOLID,
  THIN,
  type Layer,
  type Look,
  type Style,
} from './appearance'
import { frame, frameParallel, fromFraming, toFraming, STANDARD_VIEWS, VIEW_DIRECTION, type Insets, type StandardView } from './framing'
import { ALL_VISIBLE, drawnIds, isDrawnVisible, type Visibility } from './visibility'
import { enterCut } from './cuts'
import type { Point } from './measure'
import { chooseSnap, type Snap, type SnapCandidate } from './snap'

export type Theme = 'light' | 'dark'

export interface ViewState {
  /** Seen straight from above, without perspective. */
  plan: boolean
  /** IFC elevation at which a plan is cut. null shows the building from above, whole. */
  cutAt: number | null
}

export interface SectionState {
  /** The building is shown whole, but the sections are kept. */
  hidden: boolean
  /** Shows the arrows that move them, and lets a double click add more. */
  editing: boolean
}

export interface ElementRef {
  modelId: string
  localId: number
  /** What is drawn in its place when it has no geometry, like the panels of a curtain wall. */
  parts?: number[]
}

/** Local ids of what is drawn in each colour, by model. */
export type ModelColors = Readonly<Record<string, ReadonlyMap<string, number[]>>>

/** What the free part of the screen shows, as in `Framing`, and from where. */
export interface CameraState {
  center: Point
  height: number
  aspect: number
  polar: number
  azimuth: number
}

/** `normal` points to the side that is kept. */
export interface SectionPlace {
  normal: Point
  point: Point
}

interface MeasureEvents {
  onPoint: (snap: Snap) => void
  /** The point under the cursor, if any. */
  onHover: (snap: Snap | null) => void
}

/** A section the visitor made. */
interface UserSection {
  plane: OBC.SimplePlane
  isUpdating: boolean
  isStale: boolean
}

interface Hit {
  distance: number
  element: ElementRef
  point: THREE.Vector3
  /** Direction of the face, towards the camera. */
  normal: THREE.Vector3 | null
  /** Set when the visitor sees the cut of the element, not the element itself. */
  cutBy: THREE.Plane | null
}

interface LoadedModel {
  fragments: FragmentsModel
  layers: Record<Layer, number[]>
  hidden: number[]
  /** Edges of the stairs, drawn only in plans. */
  treads: THREE.LineSegments
  /** Edges of everything. Made the first time a style needs them. */
  edges: THREE.LineSegments | null
  solid: number[]
  thin: number[]
  /** Hidden or left out of what is isolated, by the visitor. */
  unseen: ReadonlySet<number>
}

type World = OBC.SimpleWorld<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>

const SECTION_CLASS = 'Section'
/** A press that moves further than this is a camera drag, not a click. */
const CLICK_TOLERANCE = 5
/** Elements wider than this in both directions, in metres, get no outline box. */
const MAX_OUTLINE = 12
/** Metres of building left around an element when the camera goes to it. */
const SURROUNDINGS = 6
/** Pixels kept free around a plan. */
const PLAN_MARGIN = 28
/** Two clicks this close in time, in milliseconds, and space, in pixels, are a double one. */
const DOUBLE_CLICK_TIME = 400
const DOUBLE_CLICK_REACH = 24
/** Milliseconds a finger stays still to open the menu. */
const LONG_PRESS = 500
/** A new section starts slightly inside the face, so that its cut is seen at once. */
const SECTION_DEPTH = 0.05
/** Size of the square that marks a section, relative to the distance of the camera. */
const SECTION_SIZE = 1.4
/** The library draws that square at this fraction of the distance. */
const SECTION_SCALE = 1 / 7
/** Pixels at which the cursor sticks to a corner. A finger needs more. */
const SNAP_REACH = 12
/** Metres a corner may be behind the surface under the cursor and still count as visible. */
const SNAP_DEPTH = 0.4
const STOREY_DEPTH = 1.5
/** Where the sun of the style with shadows is, seen from the building. */
const SUN_DIRECTION = new THREE.Vector3(-0.25, 0.75, -0.75).normalize()
/** Metres from a camera without perspective to what it looks at. The library uses the same. */
const PARALLEL_DISTANCE = 200
/** Marks the material of the selected element. */
const SELECTED = 'selected'
/** Milliseconds between two drawings of the shadows. */
const SHADOWS_INTERVAL = 250
/** Elements whose edges are made in one go, so that the page keeps responding. */
const EDGES_BATCH = 200
const SNAP_REACH_TOUCH = 24

/**
 * The 3D engine. It knows nothing about React: the interface calls its methods and
 * listens to its events.
 */
export class Viewer {
  onPick: (element: ElementRef | null) => void = () => {}
  /** Right click, or a long press on touch, at a point of the window. */
  onMenu: (element: ElementRef | null, x: number, y: number) => void = () => {}
  /** The visitor made a section. */
  onSectionAdded: (id: string) => void = () => {}
  /** The visitor moved a section, or double-clicked on its cut. */
  onSectionPicked: (id: string) => void = () => {}
  /** Pixels covered by the interface, so that framing avoids them. */
  getInsets: () => Insets = () => ({ top: 0, right: 0, bottom: 0, left: 0 })

  private readonly components = new OBC.Components()
  private readonly container: HTMLElement
  private readonly world: World
  private readonly fragments: OBC.FragmentsManager
  private readonly models = new Map<string, LoadedModel>()
  private readonly visible = new Set<string>()
  private readonly frame = new THREE.Box3()
  /** Corners of the building's parts, to frame its real shape. */
  private readonly corners: THREE.Vector3[] = []
  private readonly outline: LineSegments2
  /** Square under the cursor that shows where a section would go. */
  private readonly preview: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private readonly grid: OBC.SimpleGrid
  private readonly sections = new Map<string, UserSection>()
  private sectionState: SectionState = { hidden: false, editing: false }
  /** Models are loaded near the origin: scene height = IFC elevation + this. */
  private elevationOffset = 0
  private readonly lights: { ambient: number; directional: number }
  private lastShadows = 0
  private readonly sun = new THREE.DirectionalLight('#fff6e8', 2.6)
  /** Only shows the shadow that falls on it. */
  private readonly ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.28, depthWrite: false }),
  )
  private readonly abort = new AbortController()

  private view: ViewState = { plan: false, cutAt: null }
  private theme: Theme
  private style: Style = 'shaded'
  /** Of the 3D view. Plans never have perspective. */
  private isOrthographic = false
  private selection: ElementRef | null = null
  /** The rest of the 3D model is faded while something is selected. */
  private isolates = false
  /** Plane that cuts the current plan. */
  private planCutId: string | null = null
  private lastClick: { x: number; y: number; time: number } | null = null
  private press: { x: number; y: number; isMenu: boolean } | null = null
  private longPress = 0
  private visibility: Visibility = ALL_VISIBLE
  /** Colours by property. They replace those of the style in 3D. */
  private colors: ModelColors | null = null
  private measuring: MeasureEvents | null = null
  private readonly followers = new Set<() => void>()
  private hover: { x: number; y: number } | null = null
  private isHovering = false
  private readonly lastCamera = new THREE.Matrix4()
  /** Scene changes are asynchronous, so they run one at a time. */
  private queue: Promise<unknown> = Promise.resolve()
  private viewRequest = 0
  private disposed = false

  constructor(container: HTMLElement, theme: Theme) {
    this.container = container
    this.theme = theme

    const world: World = this.components.get(OBC.Worlds).create()
    this.world = world
    world.scene = new OBC.SimpleScene(this.components)
    world.scene.setup()
    world.scene.three.background = null
    world.renderer = new OBC.SimpleRenderer(this.components, container, {
      alpha: true,
      antialias: true,
    })
    world.renderer.three.setPixelRatio(Math.min(devicePixelRatio, 2))
    world.renderer.three.setClearColor(0x000000, 0)
    world.renderer.three.localClippingEnabled = true
    world.renderer.updateFragmentsOnResize = true
    world.camera = new OBC.OrthoPerspectiveCamera(this.components)
    world.camera.controls.dollyToCursor = true
    // Changing the projection keeps the size at which the building is seen.
    world.camera.projection.matchOrthoDistanceEnabled = true
    this.components.init()

    const { ambientLight, directionalLight } = world.scene.config
    this.lights = { ambient: ambientLight.intensity, directional: directionalLight.intensity }

    this.fragments = this.components.get(OBC.FragmentsManager)
    this.fragments.init(workerUrl)
    this.fragments.list.onItemSet.add(({ value: model }) => model.useCamera(world.camera.three))
    this.fragments.core.models.materials.list.onItemSet.add(({ value: material }) => {
      // Surfaces go slightly back, so that the edges drawn on them are not broken.
      material.polygonOffset = true
      material.polygonOffsetFactor = 1
      material.polygonOffsetUnits = 1
      material.clipShadows = true
      this.fade(material)
    })
    const clipper = this.components.get(OBC.Clipper)
    clipper.enabled = true
    // Clips the building only: the arrows, the grid and the cut itself have to stay whole.
    clipper.localClippingPlanes = true
    clipper.material = new THREE.MeshBasicMaterial({
      color: ACCENT.light,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    })
    this.components.get(OBF.ClipStyler).world = world

    const controls = world.camera.controls
    controls.addEventListener('update', () => void this.fragments.core.update())
    controls.addEventListener('rest', () => void this.fragments.core.update(true))
    world.onCameraChanged.add((camera) => {
      for (const { fragments } of this.models.values()) fragments.useCamera(camera.three)
      void this.fragments.core.update(true)
    })

    this.outline = new LineSegments2(
      new LineSegmentsGeometry(),
      new LineMaterial({ color: ACCENT[theme], linewidth: 2.5, depthTest: false, transparent: true }),
    )
    this.outline.renderOrder = 10
    this.outline.frustumCulled = false
    this.outline.visible = false
    this.outline.material.clippingPlanes = this.planes
    world.scene.three.add(this.outline)

    this.preview = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: ACCENT.light,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        depthTest: false,
      }),
    )
    this.preview.renderOrder = 9
    this.preview.visible = false
    world.scene.three.add(this.preview)

    world.renderer.three.shadowMap.enabled = true
    world.renderer.three.shadowMap.autoUpdate = false
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(4096, 4096)
    this.sun.shadow.normalBias = 0.06
    this.sun.visible = false
    this.ground.receiveShadow = true
    this.ground.visible = false
    world.scene.three.add(this.sun, this.sun.target, this.ground)

    this.grid = this.components.get(OBC.Grids).create(world)
    this.grid.visible = false

    world.renderer.onBeforeUpdate.add(() => this.updateShadows())
    world.renderer.onAfterUpdate.add(() => {
      const camera = world.camera.three
      const matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
      if (matrix.equals(this.lastCamera)) return
      this.lastCamera.copy(matrix)
      this.notifyFollowers()
    })

    this.listenToPointer()
  }

  /** Downloads and adds a model. It stays hidden until `setVisible`. */
  async load(id: string, url: string, onProgress: (ratio: number) => void, bytes: number) {
    if (this.models.has(id)) return
    const response = await fetch(url, { signal: this.abort.signal })
    // A static host may answer a missing file with index.html and status 200.
    const isPage = response.headers.get('content-type')?.includes('text/html')
    if (!response.ok || !response.body || isPage) throw new Error(`Could not download ${url}`)

    const data = new Uint8Array(bytes)
    let received = 0
    const reader = response.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (received + value.length > bytes) throw new Error(`${url} is larger than expected`)
      data.set(value, received)
      received += value.length
      onProgress(received / bytes)
    }
    if (received !== bytes) throw new Error(`${url} is incomplete`)

    await this.enqueue(async () => {
      const fragments = await this.fragments.core.load(data.buffer, { modelId: id })
      if (this.disposed) return
      const ids = async (category: RegExp) =>
        Object.values(await fragments.getItemsOfCategories([category])).flat()
      const layers = {} as Record<Layer, number[]>
      for (const layer of Object.keys(LAYERS) as (keyof typeof LAYERS)[]) layers[layer] = await ids(LAYERS[layer])
      const hidden = await ids(HIDDEN)
      const listed = new Set([...Object.values(layers).flat(), ...hidden])
      layers.other = (await fragments.getItemsIdsWithGeometry()).filter((item) => !listed.has(item))

      const model: LoadedModel = {
        fragments,
        layers,
        hidden,
        // Slightly raised, so the surface under each line does not cover it.
        treads: await drawEdges(fragments, layers.stair, 0.02),
        edges: null,
        solid: await ids(SOLID),
        thin: await ids(THIN),
        unseen: new Set(),
      }
      // Asked once here on purpose: the library caches it, but when the first requests overlap,
      // as they do while drawing a section, the later ones get an empty matrix.
      const coordination = await fragments.getCoordinationMatrix()
      // The first model sets the frame, so foundations in later ones do not shift the camera.
      if (this.models.size === 0) {
        this.frame.copy(await fragments.getMergedBox(layers.surface))
        this.corners.push(...(await getCorners(fragments, [...layers.surface, ...layers.line])))
        this.elevationOffset = coordination.elements[13]
        this.grid.three.position.y = this.frame.min.y
        this.placeSun()
      }
      this.models.set(id, model)

      fragments.getClippingPlanesEvent = () => [...this.planes]
      // These models are small enough to draw in full; simplified shapes look broken in a plan.
      await fragments.setLodMode(LodMode.ALL_VISIBLE)
      fragments.object.visible = false
      this.world.scene.three.add(fragments.object)
      ;(model.treads.material as THREE.Material).clippingPlanes = this.planes
      fragments.object.add(model.treads)
      if (model.hidden.length) await fragments.setVisible(model.hidden, false)
      await this.applyVisibility(id, model)
      await this.paint(model)
      await this.dress(model)
      await this.applyGhost()
    })
  }

  setVisible(id: string, visible: boolean) {
    return this.enqueue(async () => {
      const model = this.models.get(id)
      if (!model || this.visible.has(id) === visible) return
      if (visible) this.visible.add(id)
      else this.visible.delete(id)
      model.fragments.object.visible = visible
      await this.drawCuts()
      await this.fragments.core.update(true)
    })
  }

  setVisibility(visibility: Visibility) {
    return this.enqueue(async () => {
      this.visibility = visibility
      for (const [id, model] of this.models) await this.applyVisibility(id, model)
      await this.drawCuts()
      await this.fragments.core.update(true)
    })
  }

  private async applyVisibility(id: string, model: LoadedModel) {
    const { fragments, layers, unseen: before, treads, edges } = model
    const items = Object.values(layers).flat()
    const unseen = new Set(items.filter((item) => !isDrawnVisible(this.visibility, id, item)))
    const shown = [...before].filter((item) => !unseen.has(item))
    const hidden = [...unseen].filter((item) => !before.has(item))
    model.unseen = unseen
    if (shown.length) await fragments.setVisible(shown, true)
    if (hidden.length) await fragments.setVisible(hidden, false)
    filterEdges(treads, unseen)
    if (edges) filterEdges(edges, unseen)
  }

  /** Only the latest request matters: visitors may click through storeys quickly. */
  setView(view: ViewState, animate = true) {
    const request = ++this.viewRequest
    return this.enqueue(async () => {
      if (request !== this.viewRequest) return
      const cutChanged = view.cutAt !== this.view.cutAt
      const planChanged = view.plan !== this.view.plan
      const wasDrawing = this.isDrawing
      this.view = view
      if (this.isDrawing !== wasDrawing || (planChanged && this.colors)) {
        await this.clearHighlight()
        await this.applyAppearance()
        await this.highlight()
      }
      if (planChanged) this.applySections()
      if (cutChanged) this.cutPlan()
      if (planChanged || cutChanged) await this.drawCuts()
      if (planChanged) await this.moveCamera(animate)
      await this.fragments.core.update(true)
    })
  }

  setTheme(theme: Theme) {
    return this.enqueue(async () => {
      if (theme === this.theme) return
      this.theme = theme
      this.outline.material.color.set(ACCENT[theme])
      this.grid.material.uniforms.uColor.value.set(GRID[theme])
      await this.restyle()
    })
  }

  setStyle(style: Style) {
    return this.enqueue(async () => {
      if (style === this.style) return
      this.style = style
      await this.restyle()
    })
  }

  setColors(colors: ModelColors | null) {
    return this.enqueue(async () => {
      if (colors === this.colors) return
      this.colors = colors
      if (this.view.plan) return
      await this.clearHighlight()
      for (const model of this.models.values()) await this.paint(model)
      await this.highlight()
      await this.fragments.core.update(true)
    })
  }

  private async restyle() {
    await this.clearHighlight()
    await this.applyAppearance()
    await this.drawCuts()
    await this.highlight()
    await this.fragments.core.update(true)
  }

  fit(animate = true) {
    return this.enqueue(async () => {
      if (this.view.plan) await this.framePlan(animate)
      else await this.frameModel(animate)
    })
  }

  /** Shows the building, or what is isolated, from a known side of the 3D view. */
  lookFrom(view: StandardView, animate = true) {
    return this.enqueue(async () => {
      if (!this.view.plan) await this.frameModel(animate, STANDARD_VIEWS[view])
    })
  }

  getCamera(): CameraState {
    const { controls, threeOrtho, threePersp, projection } = this.world.camera
    const { polarAngle: polar, azimuthAngle: azimuth, distance } = controls
    const metres =
      projection.current === 'Orthographic'
        ? (threeOrtho.top - threeOrtho.bottom) / threeOrtho.zoom
        : distance * heightPerMetre(threePersp)
    const target = controls.getTarget(new THREE.Vector3())
    const { center, height, aspect } = toFraming(target, directionFrom(polar, azimuth), metres, this.screen)
    return { center: center.toArray(), height, aspect, polar, azimuth }
  }

  setCamera({ center, height, aspect, polar, azimuth }: CameraState) {
    return this.enqueue(async () => {
      const { controls, threeOrtho, threePersp, projection } = this.world.camera
      const isFlat = projection.current === 'Orthographic'
      const direction = directionFrom(polar, azimuth)
      const framing = { center: new THREE.Vector3(...center), height, aspect }
      const { target, height: metres } = fromFraming(framing, direction, this.screen)
      const distance = isFlat ? PARALLEL_DISTANCE : metres / heightPerMetre(threePersp)
      const position = target.clone().addScaledVector(direction, distance)
      await controls.setLookAt(...position.toArray(), ...target.toArray(), false)
      if (isFlat) await controls.zoomTo((threeOrtho.top - threeOrtho.bottom) / metres, false)
      await this.fragments.core.update(true)
    })
  }

  /** `isolate` fades the rest of the 3D model until the selection changes. */
  select(element: ElementRef | null, isolate = false) {
    return this.enqueue(async () => {
      await this.clearHighlight()
      this.selection = element
      const isolates = isolate && element !== null
      if (isolates !== this.isolates) {
        this.isolates = isolates
        this.applyLight()
        for (const model of this.models.values()) await this.dress(model)
      }
      await this.highlight()
      if (this.planes.length) await this.drawCuts()
      await this.fragments.core.update(true)
    })
  }

  /** Moves the camera to an element, keeping the current viewpoint. */
  reveal(element: ElementRef, animate = true) {
    return this.enqueue(async () => {
      const model = this.models.get(element.modelId)
      if (!model) return
      const box = await model.fragments.getMergedBox(drawnIds(element))
      if (box.isEmpty()) return
      box.expandByScalar(SURROUNDINGS)
      const { controls } = this.world.camera
      if (this.view.plan) {
        await this.fitFlat(box, animate)
        return
      }
      const eye = controls.getPosition(new THREE.Vector3())
      await this.lookAt(boxCorners(box), eye.sub(controls.getTarget(new THREE.Vector3())), animate)
    })
  }

  /** With or without perspective in the 3D view, from the same place. */
  setProjection(isOrthographic: boolean) {
    return this.enqueue(async () => {
      this.isOrthographic = isOrthographic
      if (this.view.plan) return
      await this.focus()
      await this.applyProjection()
    })
  }

  /**
   * Sizes match between projections at the depth of the target, so it goes to the surface in the
   * middle of the free part. The view does not change.
   */
  private async focus() {
    const { width, height, insets } = this.screen
    const { left, top } = this.container.getBoundingClientRect()
    const x = left + (insets.left + width - insets.right) / 2
    const y = top + (insets.top + height - insets.bottom) / 2
    const hit = await this.cast(x, y)
    if (!hit) return
    const { controls, three, projection } = this.world.camera
    const eye = controls.getPosition(new THREE.Vector3())
    const forward = three.getWorldDirection(new THREE.Vector3())
    const target = eye.clone().addScaledVector(forward, hit.point.clone().sub(eye).dot(forward))
    if (projection.current === 'Orthographic') eye.copy(target).addScaledVector(forward, -PARALLEL_DISTANCE)
    await controls.setLookAt(...eye.toArray(), ...target.toArray(), false)
  }

  private async applyProjection() {
    const { projection, controls } = this.world.camera
    await projection.set(this.isOrthographic ? 'Orthographic' : 'Perspective')
    // Without perspective, coming closer changes nothing: two fingers have to zoom.
    const { ACTION } = CameraControls
    controls.touches.two = this.isOrthographic ? ACTION.TOUCH_ZOOM_TRUCK : ACTION.TOUCH_DOLLY_TRUCK
  }

  setGrid(visible: boolean) {
    this.grid.visible = visible
  }

  setSections(state: SectionState) {
    // At once: a click made while the queue is busy already belongs to the new tool.
    const wasHidden = this.sectionState.hidden
    this.sectionState = state
    this.container.style.cursor = state.editing ? 'crosshair' : ''
    if (!state.editing) this.stopHover()
    return this.enqueue(async () => {
      this.applySections()
      if (state.hidden !== wasHidden) await this.drawCuts()
      await this.fragments.core.update(true)
    })
  }

  /** Removes the other side of the building instead. */
  flipSection(id: string) {
    return this.enqueue(async () => {
      const section = this.sections.get(id)
      if (!section) return
      const { plane } = section
      plane.setFromNormalAndCoplanarPoint(plane.normal.clone().negate(), plane.helper.position)
      await this.updateCut(id)
      this.notifyFollowers()
    })
  }

  removeSections(ids: string[]) {
    return this.enqueue(async () => {
      for (const id of ids) {
        if (!this.sections.delete(id)) continue
        this.components.get(OBF.ClipStyler).list.delete(id)
        await this.components.get(OBC.Clipper).delete(this.world, id)
      }
      await this.fragments.core.update(true)
    })
  }

  getSections(): SectionPlace[] {
    return [...this.sections.values()].map(({ plane }) => ({
      normal: plane.normal.toArray(),
      point: plane.helper.position.toArray(),
    }))
  }

  addSections(places: SectionPlace[]) {
    return this.enqueue(async () => {
      for (const { normal, point } of places) {
        await this.createSection(new THREE.Vector3(...normal).normalize(), new THREE.Vector3(...point))
      }
    })
  }

  /** Pixels of the arrow of a section, and the side below it that the arrow leaves free. */
  sectionPlace(id: string) {
    const plane = this.sections.get(id)?.plane
    const place = plane && this.project(plane.helper.position.toArray())
    const { clientWidth, clientHeight } = this.container
    if (!place || place.x < 0 || place.y < 0 || place.x > clientWidth || place.y > clientHeight) return null
    const tip = this.project(plane.helper.position.clone().add(plane.normal).toArray())
    const leansLeft = tip !== null && (tip.x - place.x) * (tip.y - place.y) > 0
    return { ...place, side: leansLeft ? ('left' as const) : ('right' as const) }
  }

  /** Until the returned function is called, clicks give points instead of selecting. */
  startMeasuring(events: MeasureEvents) {
    this.measuring = events
    this.container.style.cursor = 'crosshair'
    return () => {
      this.measuring = null
      this.stopHover()
      this.container.style.cursor = ''
    }
  }

  /** For what is drawn over the canvas. Returns the function that stops it. */
  followCamera(draw: () => void) {
    this.followers.add(draw)
    return () => {
      this.followers.delete(draw)
    }
  }

  /** Pixels from the corner of the canvas, or null when the point is behind the camera. */
  project(point: Point) {
    const { x, y, z } = new THREE.Vector3(...point).project(this.world.camera.three)
    if (z > 1) return null
    const { clientWidth, clientHeight } = this.container
    return { x: ((x + 1) / 2) * clientWidth, y: ((1 - y) / 2) * clientHeight }
  }

  async getItem({ modelId, localId }: ElementRef): Promise<ItemData | undefined> {
    const model = this.models.get(modelId)
    if (!model) return undefined
    const related = { attributes: true, relations: true }
    const [item] = await model.fragments.getItemsData([localId], {
      attributesDefault: true,
      relations: {
        IsDefinedBy: related,
        HasAssociations: related,
        ContainedInStructure: { attributes: true, relations: false },
      },
      relationsDefault: { attributes: false, relations: false },
    })
    return item
  }

  dispose() {
    this.disposed = true
    clearTimeout(this.longPress)
    this.abort.abort()
    this.outline.geometry.dispose()
    this.outline.material.dispose()
    this.preview.geometry.dispose()
    this.preview.material.dispose()
    for (const { treads } of this.models.values()) {
      treads.geometry.dispose()
      ;(treads.material as THREE.Material).dispose()
    }
    // Let the running step finish: disposing under it leaves the worker with missing models.
    void this.queue.finally(() => this.components.dispose())
  }

  /** A cut plan is drawn as lines on paper. A roof seen from above keeps its volume. */
  private get isDrawing() {
    return this.view.plan && this.view.cutAt !== null
  }

  /** Everything cutting the building now. The library changes this same list. */
  private get planes() {
    return this.world.renderer!.clippingPlanes
  }

  private notifyFollowers() {
    for (const draw of this.followers) draw()
  }

  private enqueue<T>(step: () => Promise<T>): Promise<T | undefined> {
    const run = this.queue.then(() => (this.disposed ? undefined : step()))
    this.queue = run.catch(() => {})
    return run
  }

  private listenToPointer() {
    const { signal } = this.abort
    const element = this.container
    element.addEventListener(
      'pointerdown',
      (event) => {
        const { clientX: x, clientY: y, button } = event
        clearTimeout(this.longPress)
        this.press = null
        if (!event.isPrimary || (button !== 0 && button !== 2)) return
        // On a Mac, control and click is a right click.
        this.press = { x, y, isMenu: button === 2 || (event.ctrlKey && event.pointerType === 'mouse') }
        if (event.pointerType !== 'touch') return
        this.longPress = window.setTimeout(() => {
          if (!this.press) return
          this.press = null
          void this.openMenu(x, y)
        }, LONG_PRESS)
      },
      { signal },
    )
    element.addEventListener(
      'pointerup',
      (event) => {
        const press = this.press
        this.press = null
        clearTimeout(this.longPress)
        if (!press || !event.isPrimary) return
        const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y)
        if (moved > CLICK_TOLERANCE) return
        if (press.isMenu) void this.openMenu(event.clientX, event.clientY)
        else if (this.measuring) void this.placePoint(event)
        else if (this.isSectioning) this.clickSection(event)
        else void this.pick(event.clientX, event.clientY)
      },
      { signal },
    )
    element.addEventListener(
      'pointermove',
      (event) => {
        const { press } = this
        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > CLICK_TOLERANCE) {
          clearTimeout(this.longPress)
        }
        if (!(this.measuring || this.isSectioning) || event.pointerType === 'touch' || event.buttons) return
        this.hover = { x: event.clientX, y: event.clientY }
        void this.followHover()
      },
      { signal },
    )
    element.addEventListener(
      'pointerleave',
      () => this.stopHover(),
      { signal },
    )
  }

  private async pick(x: number, y: number) {
    const hit = await this.cast(x, y)
    if (!this.disposed) this.onPick(hit?.element ?? null)
  }

  private async openMenu(x: number, y: number) {
    const hit = await this.cast(x, y)
    if (!this.disposed) this.onMenu(hit?.element ?? null, x, y)
  }

  private async placePoint({ clientX, clientY, pointerType }: PointerEvent) {
    const reach = pointerType === 'touch' ? SNAP_REACH_TOUCH : SNAP_REACH
    const snap = await this.snap(clientX, clientY, reach)
    if (snap && !this.disposed) this.measuring?.onPoint(snap)
  }

  private get isSectioning() {
    return this.sectionState.editing && !this.sectionState.hidden && !this.view.plan
  }

  private get isOnArrow() {
    return [...this.sections.values()].some(({ plane }) => plane.controls.axis !== null)
  }

  /** Counted here because phones do not send double clicks reliably. */
  private clickSection({ clientX: x, clientY: y, timeStamp: time }: PointerEvent) {
    const last = this.lastClick
    const isDouble =
      last !== null &&
      time - last.time < DOUBLE_CLICK_TIME &&
      Math.hypot(x - last.x, y - last.y) < DOUBLE_CLICK_REACH
    this.lastClick = isDouble ? null : { x, y, time }
    if (isDouble && !this.isOnArrow) void this.addSection(x, y)
  }

  private addSection(x: number, y: number) {
    return this.enqueue(async () => {
      const hit = await this.cast(x, y)
      if (!hit?.normal) return
      if (hit.cutBy) {
        const [id] = [...this.sections].find(([, { plane }]) => plane.three === hit.cutBy) ?? []
        if (id) this.onSectionPicked(id)
        return
      }
      const inwards = squareUp(hit.normal).negate()
      const point = hit.point.clone().addScaledVector(inwards, SECTION_DEPTH)
      await this.createSection(inwards, point)
    })
  }

  private async createSection(normal: THREE.Vector3, point: THREE.Vector3) {
    const clipper = this.components.get(OBC.Clipper)
    const id = clipper.createFromNormalAndCoplanarPoint(this.world, normal, point)
    const plane = clipper.list.get(id)!
    plane.size = SECTION_SIZE
    plane.controls.setColors(ACCENT.light, ACCENT.light, ACCENT.light, ACCENT.dark)
    plane.controls.addEventListener('objectChange', () => {
      this.notifyFollowers()
      void this.updateCut(id)
    })
    plane.onDraggingStarted.add(() => {
      this.stopHover()
      this.onSectionPicked(id)
    })
    this.sections.set(id, { plane, isUpdating: false, isStale: false })
    this.stopHover()
    this.applySections()
    await this.drawCuts()
    await this.fragments.core.update(true)
    if (!this.disposed) this.onSectionAdded(id)
  }

  /** Redraws one cut while its section moves. Only the last position counts. */
  private async updateCut(id: string) {
    const section = this.sections.get(id)
    if (!section) return
    section.isStale = true
    if (section.isUpdating) return
    section.isUpdating = true
    try {
      while (section.isStale && !this.disposed) {
        section.isStale = false
        await this.components.get(OBF.ClipStyler).list.get(id)?.update()
        await this.fragments.core.update(true)
      }
    } finally {
      section.isUpdating = false
    }
  }

  private applySections() {
    const { hidden, editing } = this.sectionState
    const isOn = !hidden && !this.view.plan
    for (const { plane } of this.sections.values()) {
      if (plane.enabled !== isOn) plane.enabled = isOn
      plane.visible = isOn && editing
      // Hidden arrows would still answer to the mouse.
      plane.controls.enabled = isOn && editing
    }
  }

  private stopHover() {
    this.hover = null
    this.preview.visible = false
    this.measuring?.onHover(null)
  }

  private async showPreview(x: number, y: number) {
    const hit = this.isOnArrow ? null : await this.cast(x, y)
    const isUseful = this.hover !== null && this.isSectioning && !this.isOnArrow
    this.preview.visible = isUseful && hit !== null && hit.normal !== null && hit.cutBy === null
    this.container.style.cursor = this.isOnArrow ? 'grab' : 'crosshair'
    if (!this.preview.visible || !hit?.normal) return
    const { three, threeOrtho, threePersp } = this.world.camera
    // Without perspective, the distance at which the arrows would be seen at the same size.
    const distance =
      three === (threeOrtho as THREE.Camera)
        ? (threeOrtho.top - threeOrtho.bottom) /
          threeOrtho.zoom /
          (1.9 * Math.tan(THREE.MathUtils.degToRad(threePersp.fov / 2)))
        : three.getWorldPosition(new THREE.Vector3()).distanceTo(hit.point)
    this.preview.position.copy(hit.point)
    this.preview.lookAt(hit.point.clone().add(squareUp(hit.normal)))
    this.preview.scale.setScalar(distance * SECTION_SCALE * SECTION_SIZE)
  }

  /** The mouse moves faster than the answers arrive, so only its last position counts. */
  private async followHover() {
    if (this.isHovering) return
    this.isHovering = true
    try {
      while (this.hover && !this.disposed) {
        const { x, y } = this.hover
        if (this.isSectioning) await this.showPreview(x, y)
        else {
          const snap = await this.snap(x, y, SNAP_REACH)
          if (!this.hover || !this.measuring) break
          this.measuring.onHover(snap)
        }
        if (!this.hover) break
        if (this.hover.x === x && this.hover.y === y) break
      }
    } finally {
      this.isHovering = false
    }
  }

  /** What is under the cursor, counting the filled section as part of the element. */
  private async cast(x: number, y: number): Promise<Hit | null> {
    const camera = this.world.camera.three
    const dom = this.world.renderer!.three.domElement
    const mouse = new THREE.Vector2(x, y)
    const rect = dom.getBoundingClientRect()
    const raycaster = new THREE.Raycaster()
    raycaster.setFromCamera(
      new THREE.Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2),
      camera,
    )
    const { ray } = raycaster
    const entry = enterCut(ray, this.planes)

    let nearest: Hit | null = null
    for (const id of [...this.visible]) {
      const model = this.models.get(id)!
      const hits = (await model.fragments.raycastAll({ camera, mouse, dom })) ?? []
      const seen = new Set<number>()
      for (const hit of hits.sort((a, b) => a.distance - b.distance)) {
        if (seen.has(hit.localId)) continue
        seen.add(hit.localId)
        // The section is drawn apart, so the ray falls into a cut wall and only meets the face
        // where it leaves. That means the visitor clicked on the section, in front of the rest.
        const leaves = hit.normal !== undefined && hit.normal.dot(ray.direction) > 0
        const cut =
          leaves && entry !== null && (model.solid.includes(hit.localId) || model.thin.includes(hit.localId))
        const distance = cut ? 0 : hit.distance
        if (!nearest || distance < nearest.distance) {
          const element = { modelId: id, localId: hit.localId }
          const face = cut ? entry.plane.normal : hit.normal
          const normal = face?.clone() ?? null
          if (normal && normal.dot(ray.direction) > 0) normal.negate()
          nearest = {
            distance,
            element,
            point: cut ? entry.point : hit.point,
            normal,
            cutBy: cut ? entry.plane : null,
          }
        }
      }
    }
    return nearest
  }

  private async snap(x: number, y: number, reach: number): Promise<Snap | null> {
    const camera = this.world.camera.three
    const dom = this.world.renderer!.three.domElement
    const rect = dom.getBoundingClientRect()
    const snappingClasses = [SnappingClass.POINT, SnappingClass.LINE]
    // The library only looks some centimetres around the ray, which is very little from afar,
    // so it is asked around the cursor too.
    const offsets = [-0.7, 0, 0.7].map((share) => share * reach)
    const casts = [...this.visible].flatMap((id) =>
      offsets.flatMap((dx) =>
        offsets.map((dy) =>
          this.models.get(id)!.fragments.raycastWithSnapping({
            camera,
            mouse: new THREE.Vector2(x + dx, y + dy),
            dom,
            snappingClasses,
          }),
        ),
      ),
    )
    const [hit, ...results] = await Promise.all([this.cast(x, y), ...casts])
    const candidates = results.flatMap((result) => result ?? []).map(
      ({ point, snappedEdgeP1, snappedEdgeP2 }): SnapCandidate => ({
        point,
        edge: snappedEdgeP1 && snappedEdgeP2 ? [snappedEdgeP1, snappedEdgeP2] : undefined,
      }),
    )
    const eye = camera.getWorldPosition(new THREE.Vector3())
    const forward = camera.getWorldDirection(new THREE.Vector3())
    const depth = (point: THREE.Vector3) => point.clone().sub(eye).dot(forward)
    const surface = hit?.point ?? null
    const snap = chooseSnap(candidates, {
      surface,
      sections: this.planes,
      reach,
      pixels: (point) => {
        const screen = this.project(point.toArray())
        return screen ? Math.hypot(screen.x + rect.left - x, screen.y + rect.top - y) : Infinity
      },
      isCovered: (point) => {
        if (!surface) return false
        // In a plan everything on the storey counts, from its floor up to the section.
        if (this.view.plan) return point.y < surface.y - STOREY_DEPTH
        return depth(point) > depth(surface) + SNAP_DEPTH
      },
    })
    // A plan measures horizontal distances, so its points share one height.
    if (snap && this.view.plan) snap.point[1] = this.planHeight ?? this.frame.max.y
    return snap
  }

  /** Resetting a highlight also drops the base colour, so the element is painted again. */
  private async clearHighlight() {
    const model = this.selection && this.models.get(this.selection.modelId)
    if (!model) return
    const ids = drawnIds(this.selection!)
    await model.fragments.resetHighlight(ids)
    await this.paint(model, new Set(ids))
  }

  private async highlight() {
    this.outline.visible = false
    await this.applyGhost()
    if (!this.selection) return
    const ids = drawnIds(this.selection)
    const model = this.models.get(this.selection.modelId)
    if (!model) return
    // A highlight does not replace a colour set before it.
    await model.fragments.resetHighlight(ids)
    await model.fragments.highlight(ids, {
      customId: SELECTED,
      color: new THREE.Color(ACCENT[this.theme]),
      opacity: 1,
      transparent: false,
      renderedFaces: 1,
    })
    const box = (await model.fragments.getMergedBox(ids)).expandByScalar(0.12)
    const isCutAway = this.clampToPlan(box)
    // Around a whole floor or roof a box only adds noise.
    if (!isCutAway && box.max.x - box.min.x > MAX_OUTLINE && box.max.z - box.min.z > MAX_OUTLINE) return
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(...box.getSize(new THREE.Vector3())))
    this.outline.geometry.dispose()
    this.outline.geometry = new LineSegmentsGeometry().fromEdgesGeometry(edges)
    edges.dispose()
    box.getCenter(this.outline.position)
    this.outline.visible = true
  }

  /**
   * What a plan removes, like a ceiling, is marked flat on it. Returns whether the whole box
   * was removed.
   */
  private clampToPlan({ min, max }: THREE.Box3) {
    if (this.planHeight === null) return false
    const limit = this.planHeight - 0.01
    const isCutAway = min.y >= limit
    min.y = Math.min(min.y, limit)
    max.y = Math.min(max.y, limit)
    return isCutAway
  }

  /** Scene height at which the plan is cut. */
  private get planHeight() {
    const { plan, cutAt } = this.view
    return plan && cutAt !== null ? this.elevationOffset + cutAt : null
  }

  private get look(): Look {
    const look = lookOf(this.style, this.theme, this.isDrawing)
    return this.isolates && !this.view.plan ? faded(look) : look
  }

  private applyLight() {
    const { config } = this.world.scene
    const { isFlat, hasShadows = false } = this.look
    // An ambient light of PI shows each colour exactly as defined, with no shading.
    config.ambientLight.intensity = isFlat ? Math.PI : this.lights.ambient
    config.directionalLight.intensity = isFlat || hasShadows ? 0 : this.lights.directional
    this.sun.visible = hasShadows
    this.ground.visible = hasShadows
    for (const material of this.fragments.core.models.materials.list.values()) this.fade(material)
  }

  /** The materials belong to the library, so each one remembers how it was. */
  private fade(material: THREE.Material) {
    if (material.userData.customId === SELECTED) return
    const { fade } = this.look
    const solid = (material.userData.solid ??= {
      opacity: material.opacity,
      transparent: material.transparent,
      depthWrite: material.depthWrite,
    })
    const next =
      fade === undefined ? solid : { opacity: solid.opacity * fade, transparent: true, depthWrite: false }
    if (material.transparent !== next.transparent) material.needsUpdate = true
    Object.assign(material, next)
  }

  private async applyAppearance() {
    this.applyLight()
    for (const model of this.models.values()) {
      await this.paint(model)
      await this.dress(model)
    }
    await this.applyGhost()
  }

  /** Lines and shadows of the current look. */
  private async dress(model: LoadedModel) {
    const { fragments, treads, layers } = model
    const { edges } = this.look
    treads.visible = this.isDrawing
    ;(treads.material as THREE.LineBasicMaterial).color.set(SECTION[this.theme].thin)
    if (edges && !model.edges) {
      model.edges = await drawEdges(fragments, Object.values(layers).flat())
      ;(model.edges.material as THREE.Material).clippingPlanes = this.planes
      filterEdges(model.edges, model.unseen)
      fragments.object.add(model.edges)
    }
    if (model.edges) {
      model.edges.visible = edges !== undefined
      const material = model.edges.material as THREE.LineBasicMaterial
      material.transparent = true
      material.depthWrite = false
      if (edges) {
        material.color.set(edges.color)
        material.opacity = edges.opacity
      }
    }
  }

  /** Everything but the selected element. */
  private async applyGhost() {
    const { ghost } = this.look
    if (ghost !== undefined) this.fragments.core.setGhostOpacity(ghost)
    for (const [id, { fragments }] of this.models) {
      if (ghost === undefined) fragments.clearGhost()
      else await fragments.setGhostItems(this.selection?.modelId === id ? drawnIds(this.selection) : [], true)
    }
  }

  /** The sun covers the building, its shadow included. */
  private placeSun() {
    const { center, radius } = this.frame.getBoundingSphere(new THREE.Sphere())
    const { shadow } = this.sun
    this.sun.position.copy(center).addScaledVector(SUN_DIRECTION, radius * 2)
    this.sun.target.position.copy(center)
    Object.assign(shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 4 })
    shadow.camera.updateProjectionMatrix()
    this.ground.scale.setScalar(radius * 6)
    this.ground.position.set(center.x, this.frame.min.y, center.z)
  }

  /**
   * The library adds and changes meshes at any time, and sections move, so shadows are drawn
   * again from time to time. On every frame it would cost twice as much.
   */
  private updateShadows() {
    const now = performance.now()
    if (!this.sun.visible || now - this.lastShadows < SHADOWS_INTERVAL) return
    this.lastShadows = now
    for (const { fragments } of this.models.values()) {
      fragments.object.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        const [material] = [object.material].flat() as THREE.Material[]
        // Light goes through the glass.
        object.castShadow = !material.transparent
        object.receiveShadow = true
      })
    }
    this.world.renderer!.three.shadowMap.needsUpdate = true
  }

  private async paint({ fragments, layers }: LoadedModel, only?: Set<number>) {
    const colors = this.view.plan ? undefined : this.colors?.[fragments.modelId]
    if (colors) {
      for (const [color, all] of colors) {
        const ids = only === undefined ? all : all.filter((id) => only.has(id))
        if (ids.length) await fragments.setColor(ids, new THREE.Color(color))
      }
      return
    }
    const { palette } = this.look
    for (const layer of Object.keys(layers) as Layer[]) {
      const ids = only === undefined ? layers[layer] : layers[layer].filter((id) => only.has(id))
      if (!ids.length) continue
      const color = palette[layer]
      if (color) await fragments.setColor(ids, new THREE.Color(color))
      else await fragments.resetColor(ids)
    }
  }

  private cutPlan() {
    const clipper = this.components.get(OBC.Clipper)
    if (this.planCutId) {
      this.components.get(OBF.ClipStyler).list.delete(this.planCutId)
      clipper.list.delete(this.planCutId)
      this.planCutId = null
    }
    if (this.planHeight === null) return
    const point = this.frame.getCenter(new THREE.Vector3()).setY(this.planHeight)
    const down = new THREE.Vector3(0, -1, 0)
    this.planCutId = clipper.createFromNormalAndCoplanarPoint(this.world, down, point)
    const plane = clipper.list.get(this.planCutId)!
    plane.visible = false
    plane.controls.enabled = false
  }

  /** Fills what each active plane cuts. */
  private async drawCuts() {
    const styler = this.components.get(OBF.ClipStyler)
    const { plan } = this.view
    for (const id of [...styler.list.keys()]) styler.list.delete(id)
    const active = this.planCutId
      ? [this.planCutId]
      : [...this.sections].filter(([, { plane }]) => plane.enabled).map(([id]) => id)
    if (!active.length || this.visible.size === 0) return

    const { list } = this.components.get(OBC.Classifier)
    list.delete(SECTION_CLASS)
    const visible = [...this.visible].map((id) => [id, this.models.get(id)!] as const)
    const cutTheme = plan || this.look.isThemed ? this.theme : 'light'
    const colors = SECTION[cutTheme]
    const items: Record<string, OBF.ClipEdgesItemStyle> = {}
    // Cuts fade with the model. The one of the selected element does not.
    const opacity = this.look.fade ?? 1
    const parts = { thin: colors.thin, solid: colors.solid, selected: ACCENT[cutTheme] }
    for (const part of ['thin', 'solid', 'selected'] as const) {
      const map: Record<string, Set<number>> = {}
      for (const [id, model] of visible) {
        const picked = new Set(this.selection?.modelId === id ? drawnIds(this.selection) : [])
        const ids = (
          part === 'selected'
            ? [...model.solid, ...model.thin].filter((item) => picked.has(item))
            : model[part].filter((item) => !picked.has(item))
        ).filter((item) => !model.unseen.has(item))
        if (ids.length) map[id] = new Set(ids)
      }
      if (Object.keys(map).length === 0) continue
      this.components.get(OBC.Classifier).addGroupItems(SECTION_CLASS, part, map)
      styler.styles.set(part, {
        fillsMaterial: new THREE.MeshBasicMaterial({
          color: parts[part],
          side: THREE.DoubleSide,
          ...(part !== 'selected' && opacity < 1 && { opacity, transparent: true, depthWrite: false }),
        }),
      })
      items[part] = { style: part, data: { [SECTION_CLASS]: [part] } }
    }

    await Promise.all(
      active.map((id) => styler.createFromClipping(id, { id, items, link: false }).update()),
    )
  }

  private async moveCamera(animate: boolean) {
    const { camera } = this.world
    if (this.view.plan) {
      await this.framePlan(animate)
    } else {
      camera.set('Orbit')
      await this.applyProjection()
      await this.frameModel(animate)
    }
  }

  private async frameModel(animate: boolean, direction = VIEW_DIRECTION) {
    const box = await this.isolatedBox()
    await this.lookAt(box ? boxCorners(box) : this.corners, direction, animate)
  }

  /** Around what is isolated, so that framing goes to it and not to the whole building. */
  private async isolatedBox() {
    const { isolated } = this.visibility
    if (!isolated) return null
    const box = new THREE.Box3()
    for (const id of this.visible) {
      const { fragments, unseen } = this.models.get(id)!
      const ids = [...(isolated[id] ?? [])].filter((item) => !unseen.has(item))
      if (ids.length) box.union(await fragments.getMergedBox(ids))
    }
    return box.isEmpty() ? null : box.expandByScalar(SURROUNDINGS)
  }

  private get screen() {
    const { clientWidth: width, clientHeight: height } = this.container
    return { width: Math.max(width, 1), height: Math.max(height, 1), insets: this.getInsets() }
  }

  private async lookAt(points: THREE.Vector3[], direction: THREE.Vector3, animate: boolean) {
    const { controls, threePersp, threeOrtho, projection } = this.world.camera
    if (projection.current === 'Orthographic') {
      const { target, height } = frameParallel(points, direction, this.screen)
      const position = target.clone().addScaledVector(direction.clone().normalize(), PARALLEL_DISTANCE)
      await Promise.all([
        controls.setLookAt(...position.toArray(), ...target.toArray(), animate),
        controls.zoomTo((threeOrtho.top - threeOrtho.bottom) / height, animate),
      ])
      return
    }
    const { position, target } = frame(points, direction, threePersp.fov, this.screen)
    await controls.setLookAt(...position.toArray(), ...target.toArray(), animate)
  }

  private async framePlan(animate: boolean) {
    const { camera } = this.world
    if (camera.mode.id !== 'Plan') {
      // Rise above the building first, then flatten the perspective.
      await this.lookAt(this.corners, new THREE.Vector3(0, 1, 0.001), animate)
      await camera.projection.set('Orthographic')
      camera.set('Plan')
    }
    await this.fitFlat((await this.isolatedBox()) ?? this.frame, animate)
  }

  private async fitFlat(box: THREE.Box3, animate: boolean) {
    const size = box.getSize(new THREE.Vector3())
    const { width, height, insets } = this.screen
    // Paddings are in metres, so convert the free space wanted on screen.
    const metresPerPixel = Math.max(
      size.x / Math.max(width - insets.left - insets.right - 2 * PLAN_MARGIN, 1),
      size.z / Math.max(height - insets.top - insets.bottom - 2 * PLAN_MARGIN, 1),
    )
    await this.world.camera.controls.fitToBox(box, animate, {
      paddingTop: (insets.top + PLAN_MARGIN) * metresPerPixel,
      paddingBottom: (insets.bottom + PLAN_MARGIN) * metresPerPixel,
      paddingLeft: (insets.left + PLAN_MARGIN) * metresPerPixel,
      paddingRight: (insets.right + PLAN_MARGIN) * metresPerPixel,
    })
  }
}

/** From the target to the camera. Straight from above there would be no way to know which side is up. */
const directionFrom = (polar: number, azimuth: number) =>
  new THREE.Vector3().setFromSphericalCoords(1, Math.max(polar, 1e-4), azimuth)

/** Height seen by a camera with perspective at a distance of one metre. */
const heightPerMetre = ({ fov }: THREE.PerspectiveCamera) => 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))

/** Faces that are almost level or upright, like a roof with a slight slope, count as exact. */
function squareUp(normal: THREE.Vector3) {
  const result = normal.clone().normalize()
  for (const axis of ['x', 'y', 'z'] as const) {
    if (Math.abs(result[axis]) < 0.05) result[axis] = 0
  }
  return result.normalize()
}

/**
 * L-shaped floors are left out, because their boxes would include the empty courtyard, and so are
 * elements without geometry, whose boxes are infinite.
 */
async function getCorners(fragments: FragmentsModel, ids: number[]) {
  const boxes = await fragments.getBoxes(ids)
  return boxes
    .filter((box) => !box.isEmpty())
    .filter(({ min, max }) => max.x - min.x < MAX_OUTLINE || max.z - min.z < MAX_OUTLINE)
    .flatMap(boxCorners)
}

const boxCorners = ({ min, max }: THREE.Box3) =>
  [min.x, max.x].flatMap((x) =>
    [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => new THREE.Vector3(x, y, z))),
  )

/** The real edges of the elements, without the triangles of their faces. */
async function drawEdges(fragments: FragmentsModel, ids: number[], lift = 0) {
  const points: number[] = []
  /** Vertices of each element, one after another. */
  const runs: EdgeRun[] = []
  const point = new THREE.Vector3()
  // Many elements share one shape, like the panels of a curtain wall.
  const shapes = new Map<number, THREE.BufferAttribute>()
  for (let start = 0; start < ids.length; start += EDGES_BATCH) {
    const items = await fragments.getItemsGeometry(ids.slice(start, start + EDGES_BATCH))
    await new Promise((resolve) => setTimeout(resolve))
    for (const { positions, indices, transform, representationId, localId } of items.flat()) {
      if (!positions || !indices) continue
      let vertices = representationId === undefined ? undefined : shapes.get(representationId)
      if (!vertices) {
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
        geometry.setIndex([...indices])
        vertices = new THREE.EdgesGeometry(geometry, 30).getAttribute('position') as THREE.BufferAttribute
        if (representationId !== undefined) shapes.set(representationId, vertices)
      }
      runs.push({ id: localId!, start: points.length / 3, count: vertices.count })
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i).applyMatrix4(transform)
        points.push(point.x, point.y + lift, point.z)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial())
  lines.visible = false
  lines.userData.runs = runs
  return lines
}

interface EdgeRun {
  id: number
  start: number
  count: number
}

/** Leaves out the edges of some elements. */
function filterEdges({ geometry, userData }: THREE.LineSegments, unseen: ReadonlySet<number>) {
  if (!unseen.size) {
    geometry.setIndex(null)
    return
  }
  const runs = (userData.runs as EdgeRun[]).filter(({ id }) => !unseen.has(id))
  const index = new Uint32Array(runs.reduce((sum, { count }) => sum + count, 0))
  let next = 0
  for (const { start, count } of runs) for (let i = 0; i < count; i++) index[next++] = start + i
  geometry.setIndex(new THREE.BufferAttribute(index, 1))
}
