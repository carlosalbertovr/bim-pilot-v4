import type { Theme } from './Viewer'

/** How an element is drawn. Categories that are not listed keep their IFC colour. */
export type Layer = 'surface' | 'slab' | 'stair' | 'line' | 'wood' | 'glass'

export const LAYERS: Record<Layer, RegExp> = {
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

type Palette = Partial<Record<Layer, string>>

const MODEL: Palette = { surface: '#f4f3ef', slab: '#dcdad3', stair: '#5b6462', line: '#5b6462' }

/** In a plan, surfaces take the page colour so that only the lines remain. */
const PLAN: Record<Theme, Palette> = {
  light: { surface: '#ffffff', slab: '#ffffff', stair: '#ffffff', glass: '#ffffff', line: '#7d8583', wood: '#b4bcba' },
  dark: { surface: '#14181a', slab: '#14181a', stair: '#14181a', glass: '#14181a', line: '#8a9492', wood: '#4d5658' },
}

export const palette = (theme: Theme, drawing: boolean) => (drawing ? PLAN[theme] : MODEL)

export const SECTION = {
  light: { solid: '#14181a', thin: '#7d8583' },
  dark: { solid: '#f1f4f3', thin: '#8a9492' },
}

export const ACCENT: Record<Theme, string> = { light: '#046666', dark: '#3fb3b0' }
