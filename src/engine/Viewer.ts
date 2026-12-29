import * as OBC from '@thatopen/components'
import * as OBF from '@thatopen/components-front'
import { LodMode, SnappingClass, type FragmentsModel, type ItemData } from '@thatopen/fragments'
import workerUrl from '@thatopen/fragments/worker?url'
import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { ACCENT, HIDDEN, LAYERS, palette, SECTION, SOLID, THIN, type Layer } from './appearance'
import { frame, VIEW_DIRECTION } from './framing'
import { chooseSnap, type Point, type Snap, type SnapCandidate } from './measure'

export type Theme = 'light' | 'dark'

export interface ViewState {
  /** Seen straight from above, without perspective. */
  plan: boolean
  /** null shows the building whole. */
  section: Section | null
}

export interface Section {
  /** `y` is a horizontal section. */
  axis: 'x' | 'y' | 'z'
  /** IFC elevation for `y`; for the others, metres from the side of the building. */
  at: number
  /** Which side stays. */
  keep: 'min' | 'max'
}

/** Room for the sections: width and depth in metres, and lowest and highest elevation. */
export interface Bounds {
  x: number
  z: number
  y: [min: number, max: number]
}

export interface ElementRef {
  modelId: string
  localId: number
  /** What is drawn in its place when it has no geometry, like the panels of a curtain wall. */
  parts?: number[]
}

interface MeasureEvents {
  onPoint: (snap: Snap) => void
  /** The point under the cursor, if any. */
  onHover: (snap: Snap | null) => void
}

interface LoadedModel {
  fragments: FragmentsModel
  layers: Record<Layer, number[]>
  hidden: number[]
  /** Edges of the stairs, drawn only in plans. */
  treads: THREE.LineSegments
  solid: number[]
  thin: number[]
}

type World = OBC.SimpleWorld<OBC.SimpleScene, OBC.OrthoPerspectiveCamera, OBC.SimpleRenderer>

const SECTION_CLASS = 'Section'
/** A press that moves further than this is a camera drag, not a click. */
const CLICK_TOLERANCE = 5
/** Elements wider than this in both directions, in metres, get no outline box. */
const MAX_OUTLINE = 12
/** Metres of building left around an element when the camera goes to it. */
const SURROUNDINGS = 6
/** Pixels kept free around a plan, and below it for the toolbar. */
const PLAN_MARGIN = 28
const TOOLBAR_SPACE = 92
/** Pixels at which the cursor sticks to a corner. A finger needs more. */
const SNAP_REACH = 12
/** Metres a corner may be behind the surface under the cursor and still count as visible. */
const SNAP_DEPTH = 0.4
const STOREY_DEPTH = 1.5
const SNAP_REACH_TOUCH = 24

/**
 * The 3D engine. It knows nothing about React: the interface calls its methods and
 * listens to its events.
 */
export class Viewer {
  onPick: (element: ElementRef | null) => void = () => {}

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
  /** Models are loaded near the origin: scene height = IFC elevation + this. */
  private elevationOffset = 0
  private readonly lights: { ambient: number; directional: number }
  private readonly abort = new AbortController()

  private view: ViewState = { plan: false, section: null }
  private theme: Theme
  private selection: ElementRef | null = null
  private sectionId: string | null = null
  private press: { x: number; y: number } | null = null
  private measuring: MeasureEvents | null = null
  private onCameraMove: (() => void) | null = null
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
    this.components.init()

    const { ambientLight, directionalLight } = world.scene.config
    this.lights = { ambient: ambientLight.intensity, directional: directionalLight.intensity }

    this.fragments = this.components.get(OBC.FragmentsManager)
    this.fragments.init(workerUrl)
    this.fragments.list.onItemSet.add(({ value: model }) => model.useCamera(world.camera.three))
    this.components.get(OBC.Clipper).enabled = true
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
    world.scene.three.add(this.outline)

    world.renderer.onAfterUpdate.add(() => {
      const camera = world.camera.three
      const matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
      if (matrix.equals(this.lastCamera)) return
      this.lastCamera.copy(matrix)
      this.onCameraMove?.()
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
      for (const layer of Object.keys(LAYERS) as Layer[]) layers[layer] = await ids(LAYERS[layer])

      const model: LoadedModel = {
        fragments,
        layers,
        hidden: await ids(HIDDEN),
        treads: await drawEdges(fragments, layers.stair),
        solid: await ids(SOLID),
        thin: await ids(THIN),
      }
      // Asked once here on purpose: the library caches it, but when the first requests overlap,
      // as they do while drawing a section, the later ones get an empty matrix.
      const coordination = await fragments.getCoordinationMatrix()
      // The first model sets the frame, so foundations in later ones do not shift the camera.
      if (this.models.size === 0) {
        this.frame.copy(await fragments.getMergedBox(layers.surface))
        this.corners.push(...(await getCorners(fragments, [...layers.surface, ...layers.line])))
        this.elevationOffset = coordination.elements[13]
      }
      this.models.set(id, model)

      fragments.getClippingPlanesEvent = () => [...this.world.renderer!.three.clippingPlanes]
      // These models are small enough to draw in full; simplified shapes look broken in a plan.
      await fragments.setLodMode(LodMode.ALL_VISIBLE)
      fragments.object.visible = false
      this.world.scene.three.add(fragments.object)
      fragments.object.add(model.treads)
      if (model.hidden.length) await fragments.setVisible(model.hidden, false)
      await this.paint(model)
    })
  }

  setVisible(id: string, visible: boolean) {
    return this.enqueue(async () => {
      const model = this.models.get(id)
      if (!model || this.visible.has(id) === visible) return
      if (visible) this.visible.add(id)
      else this.visible.delete(id)
      model.fragments.object.visible = visible
      await this.rebuildSection()
      await this.fragments.core.update(true)
    })
  }

  /** Only the latest request matters: visitors may click through storeys quickly. */
  setView(view: ViewState, animate = true) {
    const request = ++this.viewRequest
    return this.enqueue(async () => {
      if (request !== this.viewRequest) return
      const cutChanged = !isSameSection(view.section, this.view.section)
      const planChanged = view.plan !== this.view.plan
      const wasDrawing = this.isDrawing
      this.view = view
      if (this.isDrawing !== wasDrawing) {
        await this.clearHighlight()
        await this.applyAppearance()
        await this.highlight()
      }
      if (cutChanged) await this.rebuildSection()
      if (planChanged) await this.moveCamera(animate)
      await this.fragments.core.update(true)
    })
  }

  setTheme(theme: Theme) {
    return this.enqueue(async () => {
      if (theme === this.theme) return
      this.theme = theme
      this.outline.material.color.set(ACCENT[theme])
      await this.clearHighlight()
      await this.applyAppearance()
      await this.rebuildSection()
      await this.highlight()
      await this.fragments.core.update(true)
    })
  }

  fit(animate = true) {
    return this.enqueue(async () => {
      if (this.view.plan) await this.framePlan(animate)
      else await this.frameModel(animate)
    })
  }

  select(element: ElementRef | null) {
    return this.enqueue(async () => {
      await this.clearHighlight()
      this.selection = element
      await this.highlight()
      if (this.view.section) await this.rebuildSection()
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
      const { controls, threePersp } = this.world.camera
      if (this.view.plan) {
        await controls.fitToBox(box, animate)
        return
      }
      const eye = controls.getPosition(new THREE.Vector3())
      const direction = eye.sub(controls.getTarget(new THREE.Vector3()))
      const aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 1)
      const { position, target } = frame(boxCorners(box), direction, threePersp.fov, aspect)
      await controls.setLookAt(...position.toArray(), ...target.toArray(), animate)
    })
  }

  get bounds(): Bounds {
    const { min, max } = this.frame
    return {
      x: max.x - min.x,
      z: max.z - min.z,
      y: [min.y - this.elevationOffset, max.y - this.elevationOffset],
    }
  }

  /** Until the returned function is called, clicks give points instead of selecting. */
  startMeasuring(events: MeasureEvents) {
    this.measuring = events
    this.container.style.cursor = 'crosshair'
    return () => {
      this.measuring = null
      this.hover = null
      this.container.style.cursor = ''
    }
  }

  /** For what is drawn over the canvas. Returns the function that stops it. */
  followCamera(draw: () => void) {
    this.onCameraMove = draw
    return () => {
      this.onCameraMove = null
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
    this.abort.abort()
    this.outline.geometry.dispose()
    this.outline.material.dispose()
    for (const { treads } of this.models.values()) {
      treads.geometry.dispose()
      ;(treads.material as THREE.Material).dispose()
    }
    // Let the running step finish: disposing under it leaves the worker with missing models.
    void this.queue.finally(() => this.components.dispose())
  }

  /** A cut plan is drawn as lines on paper. A roof seen from above keeps its volume. */
  private get isDrawing() {
    return this.view.plan && this.view.section !== null
  }

  /** The part of the building on its positive side stays. */
  private get sectionPlane() {
    const { section } = this.view
    if (!section) return null
    const { axis, at, keep } = section
    const start = axis === 'y' ? this.elevationOffset : this.frame.min[axis]
    const point = this.frame.getCenter(new THREE.Vector3())
    point[axis] = start + at
    const normal = new THREE.Vector3()
    normal[axis] = keep === 'min' ? -1 : 1
    return { point, normal, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point) }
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
        this.press = event.isPrimary && event.button === 0 ? { x: event.clientX, y: event.clientY } : null
      },
      { signal },
    )
    element.addEventListener(
      'pointerup',
      (event) => {
        const press = this.press
        this.press = null
        if (!press || !event.isPrimary) return
        const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y)
        if (moved > CLICK_TOLERANCE) return
        if (this.measuring) void this.placePoint(event)
        else void this.pick(event.clientX, event.clientY)
      },
      { signal },
    )
    element.addEventListener(
      'pointermove',
      (event) => {
        if (!this.measuring || event.pointerType === 'touch' || event.buttons) return
        this.hover = { x: event.clientX, y: event.clientY }
        void this.followHover()
      },
      { signal },
    )
    element.addEventListener(
      'pointerleave',
      () => {
        this.hover = null
        this.measuring?.onHover(null)
      },
      { signal },
    )
  }

  private async pick(x: number, y: number) {
    const hit = await this.cast(x, y)
    if (!this.disposed) this.onPick(hit?.element ?? null)
  }

  private async placePoint({ clientX, clientY, pointerType }: PointerEvent) {
    const reach = pointerType === 'touch' ? SNAP_REACH_TOUCH : SNAP_REACH
    const snap = await this.snap(clientX, clientY, reach)
    if (snap && !this.disposed) this.measuring?.onPoint(snap)
  }

  /** The mouse moves faster than the answers arrive, so only its last position counts. */
  private async followHover() {
    if (this.isHovering) return
    this.isHovering = true
    try {
      while (this.hover && !this.disposed) {
        const { x, y } = this.hover
        const snap = await this.snap(x, y, SNAP_REACH)
        if (!this.hover || !this.measuring) break
        this.measuring.onHover(snap)
        if (this.hover.x === x && this.hover.y === y) break
      }
    } finally {
      this.isHovering = false
    }
  }

  /** What is under the cursor, counting the filled section as part of the element. */
  private async cast(x: number, y: number) {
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
    const onSection = this.sectionPlane && ray.intersectPlane(this.sectionPlane.plane, new THREE.Vector3())

    let nearest: { distance: number; element: ElementRef; point: THREE.Vector3 } | null = null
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
          leaves && onSection && (model.solid.includes(hit.localId) || model.thin.includes(hit.localId))
        const distance = cut ? 0 : hit.distance
        if (!nearest || distance < nearest.distance) {
          const element = { modelId: id, localId: hit.localId }
          nearest = { distance, element, point: cut ? onSection : hit.point }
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
    const surface = hit?.point ?? null
    const snap = chooseSnap(candidates, {
      surface,
      section: this.sectionPlane?.plane ?? null,
      reach,
      pixels: (point) => {
        const screen = this.project(point.toArray())
        return screen ? Math.hypot(screen.x + rect.left - x, screen.y + rect.top - y) : Infinity
      },
      isCovered: (point) => {
        if (!surface) return false
        // In a plan everything on the storey counts, from its floor up to the section.
        if (this.view.plan) return point.y < surface.y - STOREY_DEPTH
        return point.distanceTo(eye) > surface.distanceTo(eye) + SNAP_DEPTH
      },
    })
    // A plan measures horizontal distances, so its points share one height.
    if (snap && this.view.plan) snap.point[1] = this.sectionPlane?.point.y ?? this.frame.max.y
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
    if (!this.selection) return
    const ids = drawnIds(this.selection)
    const model = this.models.get(this.selection.modelId)
    if (!model) return
    // A highlight does not replace a colour set before it.
    await model.fragments.resetHighlight(ids)
    await model.fragments.highlight(ids, {
      color: new THREE.Color(ACCENT[this.theme]),
      opacity: 1,
      transparent: false,
      renderedFaces: 1,
    })
    const box = (await model.fragments.getMergedBox(ids)).expandByScalar(0.12)
    const isCutAway = this.clampToSection(box)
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
   * The section also clips the outline, so what it removes, like a ceiling in a plan, is marked
   * flat on it. Returns whether the whole box was removed.
   */
  private clampToSection({ min, max }: THREE.Box3) {
    if (!this.view.section || !this.sectionPlane) return false
    const { axis, keep } = this.view.section
    const limit = this.sectionPlane.point[axis] + (keep === 'min' ? -0.01 : 0.01)
    const isCutAway = keep === 'min' ? min[axis] >= limit : max[axis] <= limit
    const clamp = keep === 'min' ? Math.min : Math.max
    min[axis] = clamp(min[axis], limit)
    max[axis] = clamp(max[axis], limit)
    return isCutAway
  }

  private async applyAppearance() {
    const { config } = this.world.scene
    // An ambient light of PI shows each colour exactly as defined, with no shading.
    config.ambientLight.intensity = this.isDrawing ? Math.PI : this.lights.ambient
    config.directionalLight.intensity = this.isDrawing ? 0 : this.lights.directional
    for (const model of this.models.values()) await this.paint(model)
  }

  private async paint({ fragments, layers, treads }: LoadedModel, only?: Set<number>) {
    const colors = palette(this.theme, this.isDrawing)
    treads.visible = this.isDrawing
    ;(treads.material as THREE.LineBasicMaterial).color.set(SECTION[this.theme].thin)
    for (const layer of Object.keys(layers) as Layer[]) {
      const ids = only === undefined ? layers[layer] : layers[layer].filter((id) => only.has(id))
      if (!ids.length) continue
      const color = colors[layer]
      if (color) await fragments.setColor(ids, new THREE.Color(color))
      else await fragments.resetColor(ids)
    }
  }

  private async rebuildSection() {
    const clipper = this.components.get(OBC.Clipper)
    const styler = this.components.get(OBF.ClipStyler)
    if (this.sectionId) {
      styler.list.delete(this.sectionId)
      await clipper.delete(this.world, this.sectionId)
      this.sectionId = null
    }
    const { plan } = this.view
    const section = this.sectionPlane
    if (!section || this.visible.size === 0) return

    const { list } = this.components.get(OBC.Classifier)
    list.delete(SECTION_CLASS)
    const visible = [...this.visible].map((id) => [id, this.models.get(id)!] as const)
    const colors = SECTION[plan ? this.theme : 'light']
    const items: Record<string, OBF.ClipEdgesItemStyle> = {}
    const parts = { thin: colors.thin, solid: colors.solid, selected: ACCENT[plan ? this.theme : 'light'] }
    for (const part of ['thin', 'solid', 'selected'] as const) {
      const map: Record<string, Set<number>> = {}
      for (const [id, model] of visible) {
        const picked = new Set(this.selection?.modelId === id ? drawnIds(this.selection) : [])
        const ids =
          part === 'selected'
            ? [...model.solid, ...model.thin].filter((item) => picked.has(item))
            : model[part].filter((item) => !picked.has(item))
        if (ids.length) map[id] = new Set(ids)
      }
      if (Object.keys(map).length === 0) continue
      this.components.get(OBC.Classifier).addGroupItems(SECTION_CLASS, part, map)
      styler.styles.set(part, {
        fillsMaterial: new THREE.MeshBasicMaterial({ color: parts[part], side: THREE.DoubleSide }),
      })
      items[part] = { style: part, data: { [SECTION_CLASS]: [part] } }
    }

    this.sectionId = clipper.createFromNormalAndCoplanarPoint(this.world, section.normal, section.point)
    const plane = clipper.list.get(this.sectionId)
    if (plane) plane.visible = false
    await styler.createFromClipping(this.sectionId, { id: this.sectionId, items }).update()
  }

  private async moveCamera(animate: boolean) {
    const { camera } = this.world
    if (this.view.plan) {
      await this.framePlan(animate)
    } else {
      camera.set('Orbit')
      await camera.projection.set('Perspective')
      await this.frameModel(animate)
    }
  }

  private async frameModel(animate: boolean) {
    const { controls, threePersp } = this.world.camera
    const { clientWidth, clientHeight } = this.container
    const aspect = clientWidth / Math.max(clientHeight, 1)
    const { position, target } = frame(this.corners, VIEW_DIRECTION, threePersp.fov, aspect)
    await controls.setLookAt(...position.toArray(), ...target.toArray(), animate)
  }

  private async framePlan(animate: boolean) {
    const { camera } = this.world
    const { controls } = camera
    if (camera.projection.current !== 'Orthographic') {
      const above = new THREE.Vector3(0, 1, 0.001)
      const aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 1)
      const { position, target } = frame(this.corners, above, camera.threePersp.fov, aspect)
      // Rise above the building first, then flatten the perspective.
      await controls.setLookAt(...position.toArray(), ...target.toArray(), animate)
      await camera.projection.set('Orthographic')
      camera.set('Plan')
    }
    // Paddings are in metres, so convert the free space wanted on screen.
    const size = this.frame.getSize(new THREE.Vector3())
    const { clientWidth, clientHeight } = this.container
    const metresPerPixel = Math.max(
      size.x / Math.max(clientWidth - 2 * PLAN_MARGIN, 1),
      size.z / Math.max(clientHeight - PLAN_MARGIN - TOOLBAR_SPACE, 1),
    )
    await controls.fitToBox(this.frame, animate, {
      paddingTop: PLAN_MARGIN * metresPerPixel,
      paddingBottom: TOOLBAR_SPACE * metresPerPixel,
      paddingLeft: PLAN_MARGIN * metresPerPixel,
      paddingRight: PLAN_MARGIN * metresPerPixel,
    })
  }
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

const drawnIds = ({ localId, parts }: ElementRef) => parts ?? [localId]

async function drawEdges(fragments: FragmentsModel, ids: number[]) {
  const points: number[] = []
  const point = new THREE.Vector3()
  const items = ids.length ? await fragments.getItemsGeometry(ids) : []
  for (const { positions, indices, transform } of items.flat()) {
    if (!positions || !indices) continue
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3))
    geometry.setIndex([...indices])
    const edges = new THREE.EdgesGeometry(geometry, 30)
    const vertices = edges.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(transform)
      // Slightly raised, so the surface under each line does not cover it.
      points.push(point.x, point.y + 0.02, point.z)
    }
    geometry.dispose()
    edges.dispose()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial())
  lines.visible = false
  return lines
}

const isSameSection = (a: Section | null, b: Section | null) =>
  a === b || (a?.axis === b?.axis && a?.at === b?.at && a?.keep === b?.keep)
