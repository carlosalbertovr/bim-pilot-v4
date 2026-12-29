import type { Theme } from './Viewer'

type ListedLayer = 'surface' | 'slab' | 'stair' | 'line' | 'wood' | 'glass'

/** How an element is drawn. Everything that is not in a listed category is `other`. */
export type Layer = ListedLayer | 'other'

export const LAYERS: Record<ListedLayer, RegExp> = {
  surface: /^IFC(WALL|WALLSTANDARDCASE|COLUMN|BEAM|ROOF|COVERING)$/,
  slab: /^IFCSLAB$/,
  stair: /^IFC(STAIR|STAIRFLIGHT)$/,
  line: /^IFC(MEMBER|RAILING)$/,
  wood: /^IFC(DOOR|FURNISHINGELEMENT|FLOWTERMINAL)$/,
  glass: /^IFC(PLATE|WINDOW)$/,
}

export { HIDDEN } from '../../models/elementFile'

/** What the section fills in solid, and what it only outlines. */
export const SOLID = /^IFC(WALL|WALLSTANDARDCASE|COLUMN|BEAM|SLAB)$/
export const THIN = /^IFC(DOOR|WINDOW|PLATE|MEMBER|STAIRFLIGHT|RAILING|FURNISHINGELEMENT)$/

/** Layers without a colour keep the one of the IFC. */
type Palette = Partial<Record<Layer, string>>

const MODEL: Palette = { surface: '#f4f3ef', slab: '#dcdad3', stair: '#5b6462', line: '#5b6462' }

/** In a plan, every surface takes the colour of the paper so that only the lines remain. */
const PLAN: Record<Theme, Palette> = {
  light: { surface: '#ffffff', slab: '#ffffff', stair: '#ffffff', glass: '#ffffff', line: '#7a7a7a', wood: '#b5b5b5' },
  dark: { surface: '#242424', slab: '#242424', stair: '#242424', glass: '#242424', line: '#8f8f8f', wood: '#5a5a5a' },
}

/** Every layer in one colour. */
const plain = (color: string, glass = color): Palette => ({
  surface: color,
  slab: color,
  stair: color,
  line: color,
  wood: color,
  other: color,
  glass,
})

export const STYLES = ['shaded', 'edges', 'shadows', 'conceptual', 'hiddenLine', 'xray', 'wireframe'] as const
export type Style = (typeof STYLES)[number]

export interface Look {
  palette: Palette
  /** Colours are shown exactly as defined, without shading. */
  isFlat?: boolean
  edges?: { color: string; opacity: number }
  /** Share of each surface that is still seen. The selected element stays whole. */
  ghost?: number
  /** Real transparency of everything but the selected element. */
  fade?: number
  hasShadows?: boolean
  /** The model takes the colours of the theme, so its cuts do too. */
  isThemed?: boolean
}

const PAPER: Record<Theme, string> = { light: '#ffffff', dark: '#242424' }
const INK: Record<Theme, string> = { light: '#262626', dark: '#dedede' }

/** A plan is always a drawing. The style is only for the model in 3D. */
export function lookOf(style: Style, theme: Theme, isPlan: boolean): Look {
  if (isPlan) return { palette: PLAN[theme], isFlat: true, isThemed: true }
  switch (style) {
    case 'shaded':
      return { palette: MODEL }
    case 'edges':
      return { palette: MODEL, edges: { color: '#262626', opacity: 0.6 } }
    case 'shadows':
      return { palette: MODEL, hasShadows: true }
    case 'conceptual':
      return { palette: plain('#f4f3ef', '#c9d6d8'), edges: { color: '#3d4442', opacity: 0.45 } }
    case 'hiddenLine':
      return {
        palette: plain(PAPER[theme]),
        isFlat: true,
        isThemed: true,
        edges: { color: INK[theme], opacity: 0.8 },
      }
    case 'xray':
      return { palette: MODEL, isThemed: true, ghost: 0.4, edges: { color: INK[theme], opacity: 0.12 } }
    case 'wireframe':
      return { palette: MODEL, isThemed: true, ghost: 0, edges: { color: INK[theme], opacity: 0.4 } }
  }
}

/** Low, because what is behind also shows and adds up. */
const FADE = 0.06

/** The same look with everything faded, so that only the selected element stands out. */
export function faded(look: Look): Look {
  return {
    ...look,
    // A wireframe has no surfaces to fade.
    ghost: look.ghost === 0 ? 0 : undefined,
    fade: FADE,
    // Faint surfaces cannot cast a full shadow.
    hasShadows: false,
    edges: look.edges && { ...look.edges, opacity: look.edges.opacity * 0.3 },
  }
}

/**
 * Colours for the values of a property, in this order. Neighbours can be told apart with any
 * colour vision. There is no blue-green: it is the colour of what is selected.
 */
export const SERIES = ['#257de0', '#f47230', '#6a4ce2', '#f2a600', '#ee7fac', '#008a17', '#ec4647']
export const OTHER_COLOR = '#858585'
export const NO_DATA_COLOR = '#dcdcdc'

export const SECTION = {
  light: { solid: '#262626', thin: '#7a7a7a' },
  dark: { solid: '#f5f5f5', thin: '#8f8f8f' },
}

export const ACCENT: Record<Theme, string> = { light: '#046666', dark: '#3fb3b0' }

export const GRID: Record<Theme, string> = { light: '#b8b8b8', dark: '#4a4a4a' }
