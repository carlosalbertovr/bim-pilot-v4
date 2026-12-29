/**
 * Converts every model in `models/catalog.ts` to Fragments.
 *
 * Writes `public/models/<id>.<hash>.frag`, the list of its elements next to it as `.json`,
 * and `src/generated/models.json`.
 * Models whose source has not changed are skipped; use `--force` to rebuild.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { IfcImporter, SingleThreadedFragmentsModel, type MeshData } from '@thatopen/fragments'
import { Vector3 } from 'three'
import { catalog, type CatalogModel } from '../models/catalog.ts'
import { HIDDEN, type ElementFile } from '../models/elementFile.ts'
import { parseProperties } from '../src/features/viewer/properties.ts'

interface ModelAsset {
  file: string
  elementsFile: string
  bytes: number
  elements: number
  /** `counts` maps each IFC category to its number of elements in the storey. */
  storeys: { name: string; elevation: number; counts: Record<string, number> }[]
  /** Share of the surface of the model, from 0 to 1, of each material or combination of them. */
  materials: Record<string, { exterior: number; rest: number }>
}

interface SpatialNode {
  category: string | null
  localId: number | null
  children?: SpatialNode[]
}

const root = path.resolve(import.meta.dirname, '..')
const sourcesDir = path.join(root, 'models/sources')
const outputDir = path.join(root, 'public/models')
const manifestPath = path.join(root, 'src/generated/models.json')
const require = createRequire(import.meta.url)
/** Bump it when the shape of the manifest changes, so every model is rebuilt. */
const FORMAT = `7 ${HIDDEN.source}`
const force = process.argv.includes('--force')

async function toFragments(model: CatalogModel, source: Uint8Array) {
  if (model.source.endsWith('.frag')) return source
  const importer = new IfcImporter()
  importer.wasm = { path: path.dirname(require.resolve('web-ifc')) + path.sep, absolute: true }
  return importer.process({ bytes: source })
}

function attribute(value: unknown): unknown {
  return value && typeof value === 'object' && 'value' in value ? value.value : undefined
}

interface SpatialElement {
  localId: number
  category: string
  storeyId: number
  /** Elements it is made of, at any depth. */
  parts: number[]
}

/** The tree alternates category nodes (no id) and element nodes (no category). */
function readElements(tree: SpatialNode) {
  const elements: SpatialElement[] = []
  const visit = (
    node: SpatialNode,
    category: string | null,
    storeyId: number | null,
    parents: SpatialElement[],
  ) => {
    if (node.localId !== null && category === 'IFCBUILDINGSTOREY') {
      storeyId = node.localId
    } else if (node.localId !== null && category && storeyId !== null) {
      const element = { localId: node.localId, category, storeyId, parts: [] }
      for (const parent of parents) parent.parts.push(node.localId)
      elements.push(element)
      parents = [...parents, element]
    }
    for (const child of node.children ?? []) visit(child, node.category ?? category, storeyId, parents)
  }
  visit(tree, null, null, [])
  return elements
}

/** Calls back with the normal of every triangle, as long as its area. */
function eachFace(meshes: MeshData[], visit: (normal: Vector3) => void) {
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  for (const { positions, indices, transform } of meshes) {
    if (!positions || !indices) continue
    const read = (corner: Vector3, i: number) => corner.fromArray(positions, indices[i] * 3).applyMatrix4(transform)
    for (let i = 0; i < indices.length; i += 3) {
      read(a, i)
      visit(read(b, i + 1).sub(a).cross(read(c, i + 2).sub(a)).divideScalar(2))
    }
  }
}

/** Surface of an element, to know which materials are seen the most. */
function areaOf(meshes: MeshData[]) {
  let area = 0
  eachFace(meshes, (normal) => (area += normal.length()))
  return area
}

/** Seen from above. */
const FLAT = /^IFC(SLAB|ROOF|COVERING)$/
/** Seen from the side. */
const UPRIGHT = /^IFC(WALL|WALLSTANDARDCASE|PLATE)$/

/** The one that is measured on site: a floor from above, and one side of a wall. */
function usefulArea(category: string, meshes: MeshData[]) {
  if (FLAT.test(category)) {
    let area = 0
    eachFace(meshes, (normal) => (area += Math.max(0, normal.y)))
    return area
  }
  if (!UPRIGHT.test(category)) return 0
  const sides = new Map<string, number>()
  eachFace(meshes, (normal) => {
    const area = normal.length()
    if (area === 0) return
    const side = normal.divideScalar(area).toArray().map((value) => Math.round(value * 50)).join()
    sides.set(side, (sides.get(side) ?? 0) + area)
  })
  return Math.max(0, ...sides.values())
}

const round = (value: number) => Number(value.toFixed(5))

/** Layers in another order are the same materials. */
const materialName = (materials: string[]) => [...materials].sort().join(' + ')

function describe(id: string, fragments: Uint8Array) {
  const model = new SingleThreadedFragmentsModel(id, fragments)
  try {
    const storeyIds = Object.values(model.getItemsOfCategories([/^IFCBUILDINGSTOREY$/])).flat()
    const found = readElements(model.getSpatialStructure() as SpatialNode)
    const storeys = model
      .getItemsData(storeyIds)
      .map((storey, i) => {
        const counts: Record<string, number> = {}
        for (const { storeyId, category } of found) {
          if (storeyId === storeyIds[i]) counts[category] = (counts[category] ?? 0) + 1
        }
        return {
          localId: storeyIds[i],
          name: String(attribute(storey.Name) ?? ''),
          elevation: Number(Number(attribute(storey.Elevation) ?? 0).toFixed(3)),
          counts,
        }
      })
      .sort((a, b) => a.elevation - b.elevation)

    const visible = new Set(model.getItemsIdsWithGeometry())
    const types = new Map<string, number>()
    const file: ElementFile = { types: [], materials: [], elements: [] }
    const related = { attributes: true, relations: true }
    const data = model.getItemsData(
      found.map(({ localId }) => localId),
      {
        attributesDefault: true,
        relations: { IsDefinedBy: related, HasAssociations: related },
        relationsDefault: { attributes: false, relations: false },
      },
    )
    const properties = new Map(found.map(({ localId }, i) => [localId, parseProperties(data[i])]))
    const indexOf = (material: string) => {
      if (!material) return -1
      const known = file.materials.indexOf(material)
      return known < 0 ? file.materials.push(material) - 1 : known
    }
    found.forEach(({ localId, category, storeyId, parts }, i) => {
      if (HIDDEN.test(category)) return
      const tag = String(attribute(data[i].Tag) ?? '')
      const authored = String(attribute(data[i].Name) ?? '')
      // Revit ends each name with the tag, which would make every element its own type.
      const name = tag && authored.endsWith(`:${tag}`) ? authored.slice(0, -tag.length - 1) : authored
      const key = `${category}/${name}`
      let type = types.get(key)
      if (type === undefined) {
        type = file.types.push([category, name]) - 1
        types.set(key, type)
      }
      const storey = storeys.findIndex((candidate) => candidate.localId === storeyId)
      const { isExternal, materials } = properties.get(localId)!
      const external = isExternal === null ? -1 : Number(isExternal)
      // A stair has no material, but its flights do.
      const own = materials.length ? materials : parts.flatMap((part) => properties.get(part)?.materials ?? [])
      const material = indexOf(materialName([...new Set(own)]))
      if (visible.has(localId)) file.elements.push([localId, type, storey, tag, material, external, 0, 0])
      else {
        const drawn = parts.filter((part) => visible.has(part))
        // Without geometry of its own or in its parts there is nothing to show.
        if (drawn.length) file.elements.push([localId, type, storey, tag, material, external, 0, 0, drawn])
      }
    })
    const measure = (category: string, ids: number[]) => ({
      area: model.getItemsGeometry(ids).reduce((sum, meshes) => sum + usefulArea(category, meshes), 0),
      volume: ids.reduce((sum, id) => sum + model.getItemsVolume([id]), 0),
    })
    const categories = new Map(found.map(({ localId, category }) => [localId, category]))
    for (const element of file.elements) {
      const [localId, type, , , , , , , parts] = element
      // What is made of listed elements, like a curtain wall, does not repeat their quantities.
      const own = parts?.filter((part) => categories.get(part) === 'IFCSTAIRFLIGHT') ?? [localId]
      const { area, volume } = measure(file.types[type][0], own)
      element[6] = round(area)
      element[7] = round(volume)
    }
    // The same ones the tree lists: flights belong to their stair.
    const listed = file.elements.filter(([, type]) => file.types[type][0] !== 'IFCSTAIRFLIGHT')
    const materials: ModelAsset['materials'] = {}
    // Those without geometry of their own are seen through their parts.
    const drawn = file.elements.filter(([id]) => visible.has(id))
    const areas = model.getItemsGeometry(drawn.map(([id]) => id)).map(areaOf)
    const total = areas.reduce((sum, area) => sum + area, 0)
    drawn.forEach(([, , , , index, external], i) => {
      const name = file.materials[index]
      if (name) (materials[name] ??= { exterior: 0, rest: 0 })[external === 1 ? 'exterior' : 'rest'] += areas[i] / total
    })
    return {
      info: {
        elements: listed.length,
        materials,
        storeys: storeys.map(({ name, elevation, counts }) => ({ name, elevation, counts })),
      },
      file,
    }
  } finally {
    model.dispose()
  }
}

async function readManifest(): Promise<Record<string, ModelAsset>> {
  if (force || !existsSync(manifestPath)) return {}
  return JSON.parse(await readFile(manifestPath, 'utf8'))
}

/** Both take part in the conversion. */
const versions = await Promise.all(
  ['@thatopen/fragments', 'web-ifc'].map(async (name) => {
    const file = path.join(root, 'node_modules', name, 'package.json')
    const { version } = JSON.parse(await readFile(file, 'utf8')) as { version: string }
    return `${name}@${version}`
  }),
)

const models = catalog.flatMap((project) => project.models)
const duplicate = models.find((model, i) => models.findIndex((m) => m.id === model.id) !== i)
if (duplicate) throw new Error(`Duplicate model id in the catalogue: "${duplicate.id}"`)

await mkdir(outputDir, { recursive: true })
await mkdir(path.dirname(manifestPath), { recursive: true })

const previous = await readManifest()
const manifest: Record<string, ModelAsset> = {}
const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(2)} MB`

for (const model of models) {
  const sourcePath = path.join(sourcesDir, model.source)
  if (!existsSync(sourcePath)) {
    throw new Error(`"${model.id}" needs models/sources/${model.source}, which does not exist`)
  }
  const source = new Uint8Array(await readFile(sourcePath))
  // The versions and the manifest format are part of the hash, so upgrading rebuilds everything.
  // Browsers keep these files for a year (vercel.json): a file that changes needs another name.
  const hash = createHash('sha256').update(FORMAT).update(versions.join()).update(source).digest('hex').slice(0, 8)
  const file = `${model.id}.${hash}.frag`
  const elementsFile = `${model.id}.${hash}.json`
  const known = previous[model.id]

  const isBuilt = [file, elementsFile].every((name) => existsSync(path.join(outputDir, name)))
  if (known?.file === file && isBuilt) {
    manifest[model.id] = known
    console.log(`= ${model.id} (unchanged)`)
    continue
  }

  const fragments = await toFragments(model, source)
  const { info, file: elements } = describe(model.id, fragments)
  if (info.elements === 0) throw new Error(`"${model.id}" has no visible elements`)
  if (info.storeys.length === 0) console.warn(`! ${model.id} has no storeys: no floor plans`)

  await writeFile(path.join(outputDir, file), fragments)
  await writeFile(path.join(outputDir, elementsFile), JSON.stringify(elements))
  manifest[model.id] = { file, elementsFile, bytes: fragments.byteLength, ...info }
  console.log(
    `+ ${model.id}: ${megabytes(source.byteLength)} -> ${megabytes(fragments.byteLength)}, ` +
      `${info.elements} elements, ${info.storeys.length} storeys`,
  )
}

// Remove only files left over from earlier versions of the catalogue.
const current = new Set(Object.values(manifest).flatMap((asset) => [asset.file, asset.elementsFile]))
for (const file of await readdir(outputDir)) {
  if (/\.(frag|json)$/.test(file) && !current.has(file)) await unlink(path.join(outputDir, file))
}

await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
