import { catalog, type CatalogModel, type CatalogProject } from '../../../models/catalog'
import generated from '@/generated/models.json'

export interface Storey {
  name: string
  elevation: number
  /** Elements per IFC category. */
  counts: Record<string, number>
}

export interface Model extends CatalogModel {
  /** Where the browser downloads the fragments from. */
  url: string
  /** Where it downloads the list of elements from. */
  elementsUrl: string
  bytes: number
  elements: number
  storeys: Storey[]
  /** Share of the surface of the model, from 0 to 1, of each material or combination of them. */
  materials: Record<string, { exterior: number; rest: number }>
}

export interface Project extends Omit<CatalogProject, 'models'> {
  models: Model[]
}

interface Asset {
  file: string
  elementsFile: string
  bytes: number
  elements: number
  storeys: Storey[]
  /** Share of the surface of the model, from 0 to 1, of each material or combination of them. */
  materials: Record<string, { exterior: number; rest: number }>
}

type Assets = Record<string, Asset>

// Each storey lists different categories, which TypeScript infers as optional keys.
const assets = generated as unknown as Assets

export const projects: Project[] = catalog.map((project) => ({
  ...project,
  models: project.models.map((model) => {
    const asset = assets[model.id]
    if (!asset) throw new Error(`"${model.id}" is not built. Run: npm run models:build`)
    const { file, elementsFile, ...info } = asset
    const folder = `${import.meta.env.BASE_URL}models/`
    return { ...model, ...info, url: folder + file, elementsUrl: folder + elementsFile }
  }),
}))
