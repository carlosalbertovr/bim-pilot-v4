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
import { IfcImporter, SingleThreadedFragmentsModel } from '@thatopen/fragments'
import { catalog, type CatalogModel } from '../models/catalog.ts'
import { HIDDEN, type ElementFile } from '../models/elementFile.ts'

interface ModelAsset {
  file: string
  elementsFile: string
  bytes: number
  elements: number
  /** `counts` maps each IFC category to its number of elements in the storey. */
  storeys: { name: string; elevation: number; counts: Record<string, number> }[]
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
const FORMAT = `3 ${HIDDEN.source}`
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
    const file: ElementFile = { types: [], elements: [] }
    const data = model.getItemsData(found.map(({ localId }) => localId))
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
      if (visible.has(localId)) file.elements.push([localId, type, storey, tag])
      else {
        const drawn = parts.filter((part) => visible.has(part))
        // Without geometry of its own or in its parts there is nothing to show.
        if (drawn.length) file.elements.push([localId, type, storey, tag, drawn])
      }
    })
    return {
      info: {
        // The same ones the tree lists: flights belong to their stair.
        elements: file.elements.filter(([, type]) => file.types[type][0] !== 'IFCSTAIRFLIGHT').length,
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

const { version } = JSON.parse(
  await readFile(path.join(root, 'node_modules/@thatopen/fragments/package.json'), 'utf8'),
) as { version: string }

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
  // The converter version and manifest format are part of the hash, so upgrading it rebuilds everything.
  const hash = createHash('sha256').update(FORMAT).update(version).update(source).digest('hex').slice(0, 8)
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
