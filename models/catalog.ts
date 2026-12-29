/**
 * Hand-written catalogue of the models shipped with the app.
 * Shared by the browser app and by `scripts/build-models.ts`.
 *
 * To add a model: put the file in `models/sources/`, add it here and run
 * `npm run models:build`.
 */
export type Locale = 'es' | 'en'
export type Localized = Record<Locale, string>
export type Discipline = 'architecture' | 'structure' | 'mep'

export interface CatalogModel {
  /** Unique across the whole catalogue. Also the model id inside the viewer. */
  id: string
  discipline: Discipline
  /** File in `models/sources/`: an `.ifc`, or an already converted `.frag`. */
  source: `${string}.ifc` | `${string}.frag`
}

export interface CatalogProject {
  id: string
  name: Localized
  description: Localized
  credit: { label: string; url: string }
  models: CatalogModel[]
}

export const catalog: CatalogProject[] = [
  {
    id: 'school',
    name: { es: 'Escuela', en: 'School' },
    description: {
      es: 'Edificio escolar de tres plantas, con la arquitectura y la estructura en modelos separados.',
      en: 'Three-storey school building, with architecture and structure as separate models.',
    },
    credit: {
      label: 'That Open Company (MIT)',
      url: 'https://github.com/ThatOpen/engine_components',
    },
    models: [
      { id: 'school-architecture', discipline: 'architecture', source: 'school_arq.frag' },
      { id: 'school-structure', discipline: 'structure', source: 'school_str.ifc' },
    ],
  },
]
