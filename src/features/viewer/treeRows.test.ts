import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ElementFile } from '../../../models/elementFile'
import { projects } from '@/features/catalog/projects'
import { readElements, typeName } from './elementList'
import { buildTree, findPath, PAGE, search, visibleRows, type TreeNode } from './treeRows'
import { mergeStoreys } from './storeys'

const labels = new Proxy({}, { get: (_, kind) => String(kind) }) as Record<string, string>
const texts = { kinds: { ...labels, wall: 'Muros', door: 'Puertas' }, kind: { ...labels, wall: 'Muro', door: 'Puerta' } }

const [architecture] = projects[0].models
const file = JSON.parse(readFileSync(`public${architecture.elementsUrl}`, 'utf8')) as ElementFile
const elements = readElements(architecture, file)
const storeys = mergeStoreys([architecture])
const second = storeys.find(({ name }) => name === '02 - Floor')!
const onSecond = elements.filter(({ storeyId }) => storeyId === second.id)
const models = [{ id: architecture.id, name: 'Arquitectura', storeys }]
const kindsText = { kinds: texts.kinds, kind: texts.kind } as never

describe('element list', () => {
  it('has the same walls, doors and stairs as the storey', () => {
    const count = (kind: string) => onSecond.filter((element) => element.kind === kind).length
    expect(count('wall')).toBe(45)
    expect(count('door')).toBe(31)
    expect(count('stair')).toBe(second.counts.IFCSTAIR)
  })

  it('gives parts to elements without geometry', () => {
    const wall = elements.find(({ kind }) => kind === 'curtainWall')!
    expect(wall.ref.parts!.length).toBeGreaterThan(0)
  })

  it('leaves out what the viewer hides', () => {
    expect(elements.some(({ category }) => category === 'IFCSITE')).toBe(false)
  })

  it('shortens type names without losing the family', () => {
    expect(typeName('Structural Columns : M_Round : 450mm')).toBe('M_Round: 450mm')
    expect(typeName('M_Fixed:0915 x 1220mm')).toBe('M_Fixed: 0915 x 1220mm')
    expect(typeName('Chair:Chair')).toBe('Chair')
  })
})

describe('search', () => {
  it('ignores case and accents, and needs every word', () => {
    expect(search(onSecond, 'PUÉRTA', kindsText)).toHaveLength(31)
    const double = search(onSecond, 'puerta double', kindsText)
    expect(double.length).toBeGreaterThan(0)
    expect(double.every(({ kind, type }) => kind === 'door' && /double/i.test(type))).toBe(true)
  })

  it('finds an element by its number', () => {
    const { tag } = onSecond.find(({ kind }) => kind === 'wall')!
    expect(search(elements, tag, kindsText).map((element) => element.tag)).toContain(tag)
  })
})

describe('tree', () => {
  const total = (nodes: TreeNode[]) => nodes.reduce((sum, { count }) => sum + count, 0)

  it('keeps every element', () => {
    expect(total(buildTree(elements, kindsText, models))).toBe(elements.length)
  })

  it('finds the groups that contain an element', () => {
    const tree = buildTree(elements, kindsText, models)
    const element = onSecond.find(({ kind }) => kind === 'door')!
    const path = findPath(tree, `${element.ref.modelId}/${element.ref.localId}`)!
    expect(path.groups).toHaveLength(4)
    expect(path.groups[1]).toBe(`${architecture.id}/${second.id}`)
    const open = Object.fromEntries(path.groups.map((key) => [key, true]))
    const rows = visibleRows(tree, open, {}, false)
    expect(rows.some(({ node }) => node.element?.ref === element.ref)).toBe(true)
  })

  it('starts with the storeys and opens a small search down to the elements', () => {
    const tree = buildTree(elements, kindsText, models)
    expect(visibleRows(tree, {}, {}, false)).toHaveLength(1 + tree[0].children.length)
    const doors = buildTree(search(onSecond, 'puerta', kindsText), kindsText, models)
    expect(visibleRows(doors, {}, {}, true).filter(({ node }) => node.element)).toHaveLength(31)
    expect(visibleRows(doors, { [doors[0].key]: false }, {}, true)).toHaveLength(1)
  })

  it('shows long groups in steps', () => {
    const items = elements.filter(({ type }) => type === 'Rectangular Mullion: 50 x 150mm')
    const tree = buildTree(items, kindsText, models)
    const [storey] = tree[0].children
    const group = storey.children[0].children[0]
    const open = { [storey.key]: true, [storey.children[0].key]: true, [group.key]: true }
    const rows = visibleRows(tree, open, {}, false)
    expect(rows.filter(({ node }) => node.element)).toHaveLength(PAGE)
    expect(rows.filter(({ more }) => more)).toHaveLength(1)
    const more = visibleRows(tree, open, { [group.key]: 2 * PAGE }, false)
    expect(more.filter(({ node }) => node.element)).toHaveLength(2 * PAGE)
  })
})
