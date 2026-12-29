import type { ElementRef } from '@/engine/Viewer'
import { KIND_ORDER, type ElementKind } from './elementKinds'
import type { ListedElement } from './elementList'

export interface TreeNode {
  key: string
  label: string
  count: number
  children: TreeNode[]
  /** Only in the last level. */
  element?: { ref: ElementRef; storeyId: string }
}

interface Labels {
  kinds: Record<ElementKind, string>
  kind: Record<ElementKind, string>
}

/** Long groups are shown in steps of this many elements. */
export const PAGE = 100
/** A search with this many results or fewer opens down to the elements. */
const FEW_RESULTS = 50

const { compare } = new Intl.Collator(undefined, { numeric: true })

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Every word has to appear in the kind, the type, the IFC category or the number. */
export function search(elements: ListedElement[], query: string, labels: Labels) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return elements
  const texts = new Map<string, string>()
  return elements.filter(({ kind, type, category, tag }) => {
    const id = `${category}/${type}`
    let text = texts.get(id)
    if (text === undefined) {
      text = normalize(`${labels.kinds[kind]} ${labels.kind[kind]} ${type} ${category}`)
      texts.set(id, text)
    }
    return words.every((word) => text.includes(word) || tag.includes(word))
  })
}

export interface TreeModel {
  id: string
  name: string
  storeys: { id: string; name: string }[]
}

/** Model, storey, kind, type and element. */
export function buildTree(elements: ListedElement[], labels: Labels, models: TreeModel[]): TreeNode[] {
  const byModel = Map.groupBy(elements, ({ ref }) => ref.modelId)
  return models.flatMap((model) => {
    const list = byModel.get(model.id)
    if (!list) return []
    const byStorey = Map.groupBy(list, ({ storeyId }) => storeyId)
    const children = model.storeys.flatMap(({ id, name }) => {
      const items = byStorey.get(id)
      if (!items) return []
      const key = `${model.id}/${id}`
      return [{ key, label: name, count: items.length, children: kindNodes(items, key, labels) }]
    })
    return [{ key: model.id, label: model.name, count: list.length, children }]
  })
}

/** Groups that contain an element, from the outside in, and its place in the last one. */
export function findPath(nodes: TreeNode[], key: string): { groups: string[]; index: number } | null {
  const index = nodes.findIndex((node) => node.key === key)
  if (index >= 0) return { groups: [], index }
  for (const node of nodes) {
    const path = node.children.length > 0 && findPath(node.children, key)
    if (path) return { ...path, groups: [node.key, ...path.groups] }
  }
  return null
}

/** Every element inside a node, or the node itself. */
export const refsOf = (node: TreeNode): ElementRef[] =>
  node.element ? [node.element.ref] : node.children.flatMap(refsOf)

export const elementKey = ({ modelId, localId }: ElementRef) => `${modelId}/${localId}`

function kindNodes(elements: ListedElement[], parent: string, labels: Labels): TreeNode[] {
  const byKind = Map.groupBy(elements, ({ kind }) => kind)
  return KIND_ORDER.flatMap((kind) => {
    const list = byKind.get(kind)
    if (!list) return []
    const key = `${parent}/${kind}`
    const types = [...Map.groupBy(list, ({ type }) => type)]
      .map(([type, items]) => ({
        key: `${key}/${type}`,
        label: type || labels.kinds[kind],
        count: items.length,
        children: items.toSorted((a, b) => compare(a.tag, b.tag)).map(({ ref, tag, storeyId }) => ({
          key: elementKey(ref),
          label: `${labels.kind[kind]} ${tag || ref.localId}`,
          count: 1,
          children: [],
          element: { ref, storeyId },
        })),
      }))
      .sort((a, b) => compare(a.label, b.label))
    return [{ key, label: labels.kinds[kind], count: list.length, children: types }]
  })
}

export interface TreeRow {
  node: TreeNode
  level: number
  position: number
  siblings: number
  open: boolean
  parent: string | null
  /** Set in the row that shows more elements of a long group. */
  more?: number
}

/** The rows on screen, in order. `open` holds what the visitor opened or closed. */
export function visibleRows(
  tree: TreeNode[],
  open: Record<string, boolean>,
  limits: Record<string, number>,
  searching: boolean,
): TreeRow[] {
  const total = tree.reduce((sum, { count }) => sum + count, 0)
  const isOpen = ({ key, children }: TreeNode, level: number) => {
    const groupsOfElements = children[0]?.element !== undefined
    if (level === 1) return open[key] ?? true
    return open[key] ?? (searching && (!groupsOfElements || total <= FEW_RESULTS))
  }

  const rows: TreeRow[] = []
  const visit = (nodes: TreeNode[], level: number, parent: TreeNode | null) => {
    const limit = parent ? (limits[parent.key] ?? PAGE) : Infinity
    const shown = nodes.slice(0, limit)
    shown.forEach((node, i) => {
      const opened = node.children.length > 0 && isOpen(node, level)
      rows.push({
        node,
        level,
        position: i + 1,
        siblings: nodes.length,
        open: opened,
        parent: parent?.key ?? null,
      })
      if (opened) visit(node.children, level + 1, node)
    })
    if (parent && nodes.length > shown.length) {
      rows.push({
        node: { key: `${parent.key}/more`, label: '', count: 0, children: [] },
        level,
        position: shown.length + 1,
        siblings: nodes.length,
        open: false,
        parent: parent.key,
        more: Math.min(PAGE, nodes.length - shown.length),
      })
    }
  }
  visit(tree, 1, null)
  return rows
}
