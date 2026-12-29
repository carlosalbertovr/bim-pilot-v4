import { STYLES, type Style } from '@/engine/appearance'
import type { CameraState, SectionPlace } from '@/engine/Viewer'
import { COLOR_PROPERTIES, type ColorProperty } from './coloring'

/** What a shared link opens. Models and storeys are positions in the lists of the project. */
export interface SharedView {
  /** Changes with the model files. Elements of another version are not the same ones. */
  version: string
  models: number[]
  storey: number | null
  camera: CameraState
  isOrthographic: boolean
  style: Style
  colorBy: ColorProperty | null
  element: { model: number; localId: number; fromTree: boolean } | null
  /** By model, as `packIds` writes them. */
  isolated: Record<number, string> | null
  hidden: Record<number, string>
  sections: SectionPlace[]
  areSectionsHidden: boolean
}

// Neither character is changed by URLSearchParams, and numbers use neither.
const COMMA = '_'
const LINE = '*'

const write = (values: number[]) => values.map((value) => Number(value.toFixed(3))).join(COMMA)

function read(text: string | null, length?: number) {
  if (!text) return null
  const values = text.split(COMMA).map(Number)
  return values.every(Number.isFinite) && (length === undefined || values.length === length) ? values : null
}

const oneOf = <Value extends string>(values: readonly Value[], text: string | null) =>
  values.find((value) => value === text) ?? null

export function writeLink(view: SharedView) {
  const { camera, element } = view
  const params = new URLSearchParams({ v: view.version, m: write(view.models) })
  if (view.storey !== null) params.set('l', String(view.storey))
  const { center, height, aspect, polar, azimuth } = camera
  params.set('c', write([...center, height, aspect, polar, azimuth]))
  if (view.isOrthographic) params.set('o', '1')
  if (view.style !== 'shaded') params.set('s', view.style)
  if (view.colorBy) params.set('p', view.colorBy)
  if (element) params.set('e', write([element.model, element.localId, Number(element.fromTree)]))
  for (const [model, ids] of Object.entries(view.isolated ?? {})) params.set(`i${model}`, ids)
  for (const [model, ids] of Object.entries(view.hidden)) if (ids) params.set(`h${model}`, ids)
  if (view.sections.length) {
    params.set('x', view.sections.map(({ normal, point }) => write([...normal, ...point])).join(LINE))
    if (view.areSectionsHidden) params.set('xh', '1')
  }
  return params.toString()
}

/** null when it is not a link of ours. Parts that make no sense are left out. */
export function readLink(hash: string): SharedView | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const camera = read(params.get('c'), 7)
  const version = params.get('v')
  if (!version || !camera || camera[3] <= 0 || camera[4] <= 0) return null
  const [x, y, z, height, aspect, polar, azimuth] = camera
  const element = read(params.get('e'), 3)
  const byModel = (letter: string) =>
    Object.fromEntries(
      [...params].flatMap(([key, ids]) => (key[0] === letter && /^\d$/.test(key.slice(1)) ? [[key[1], ids]] : [])),
    ) as Record<number, string>
  const isolated = byModel('i')
  return {
    version,
    // Empty when every model is off, which is not the same as a damaged link.
    models: read(params.get('m')) ?? (params.get('m') === '' ? [] : [0]),
    storey: read(params.get('l'), 1)?.[0] ?? null,
    camera: { center: [x, y, z], height, aspect, polar, azimuth },
    isOrthographic: params.has('o'),
    style: oneOf(STYLES, params.get('s')) ?? 'shaded',
    colorBy: oneOf(COLOR_PROPERTIES, params.get('p')),
    element: element && { model: element[0], localId: element[1], fromTree: element[2] === 1 },
    isolated: Object.keys(isolated).length ? isolated : null,
    hidden: byModel('h'),
    sections: (params.get('x')?.split(LINE) ?? []).flatMap((line) => {
      const values = read(line, 6)
      if (!values || Math.hypot(values[0], values[1], values[2]) < 0.5) return []
      const [a, b, c, d, e, f] = values
      return [{ normal: [a, b, c], point: [d, e, f] } satisfies SectionPlace]
    }),
    areSectionsHidden: params.has('xh'),
  }
}

/**
 * Says which of `all` are in a short text. Usually, the lengths of the runs that are out and in, by
 * turns. When they are too scattered for that, one bit for each, so thousands always fit in a link.
 */
export function packIds(ids: ReadonlySet<number>, all: number[]) {
  const runs = [0]
  const bytes = new Uint8Array(Math.ceil(all.length / 8))
  all.forEach((id, i) => {
    const isIn = ids.has(id)
    if (isIn) bytes[i >> 3] |= 1 << (i & 7)
    // Even positions count those that are out.
    if (isIn === (runs.length % 2 === 1)) runs.push(0)
    runs[runs.length - 1] += 1
  })
  // The last run that is out says nothing.
  if (runs.length % 2 === 1) runs.pop()
  const asRuns = runs.map((length) => length.toString(36)).join('.')
  const asBits = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  return asRuns.length <= asBits.length ? asRuns : asBits
}

export function unpackIds(text: string, all: number[]) {
  const ids = new Set<number>()
  if (text.includes('.')) {
    let start = 0
    text.split('.').forEach((run, i) => {
      const end = start + (parseInt(run, 36) || 0)
      if (i % 2 === 1) for (const id of all.slice(start, end)) ids.add(id)
      start = end
    })
    return ids
  }
  try {
    const bytes = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
    all.forEach((id, i) => {
      if ((bytes.charCodeAt(i >> 3) >> (i & 7)) & 1) ids.add(id)
    })
  } catch {
    // Damaged text: as if nothing was in it.
  }
  return ids
}
