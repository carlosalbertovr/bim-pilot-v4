import type { Viewer } from '@/engine/Viewer'
import { ALL_VISIBLE, drawnIds, isDrawnVisible, isEverythingVisible, isVisible, type Visibility } from '@/engine/visibility'
import type { Model } from '@/features/catalog/projects'
import { elementsOf, useElementLists, type ListedElement } from './elementList'
import { packIds, readLink, unpackIds, writeLink, type SharedView } from './link'
import { mainModel, project, storeyNames, storeysOf, useViewer, type ModelStatus } from './store'

const { models } = project
const version = models.map(({ elementsUrl }) => elementsUrl.split('.').at(-2)!.slice(0, 4)).join('')
const storeyIds = [...storeyNames.keys()]

const listOf = (model: Model) => elementsOf([model], useElementLists.getState().lists)
const idsOf = (elements: ListedElement[]) =>
  [...new Set(elements.flatMap(({ ref }) => drawnIds(ref)))].sort((a, b) => a - b)

/** Address that opens what is on the screen now. Measurements are not in it. */
export function currentLink(viewer: Viewer) {
  const state = useViewer.getState()
  const { selection, visibility, storeyId } = state
  const on = models.flatMap((model, i) => (state.models[model.id] === 'on' ? [i] : []))

  const pack = (drawn: Visibility['hidden']) =>
    Object.fromEntries(
      on.flatMap((i) => {
        const ids = drawn[models[i].id]
        if (!ids) return []
        const list = listOf(models[i])
        if (!list.length) throw new Error(`The elements of ${models[i].id} are not loaded yet`)
        return [[i, packIds(ids, idsOf(list))]]
      }),
    )
  const view: SharedView = {
    version,
    models: on,
    storey: storeyId === null ? null : storeyIds.indexOf(storeyId),
    camera: viewer.getCamera(),
    isOrthographic: state.isOrthographic,
    style: state.style,
    colorBy: state.colorBy,
    element: selection && {
      model: models.findIndex(({ id }) => id === selection.modelId),
      localId: selection.localId,
      fromTree: state.fromTree,
    },
    isolated: visibility.isolated && pack(visibility.isolated),
    hidden: isEverythingVisible(visibility) ? {} : pack(visibility.hidden),
    sections: viewer.getSections(),
    areSectionsHidden: state.areSectionsHidden,
  }
  const { origin, pathname, search } = location
  return `${origin}${pathname}${search}#${writeLink(view)}`
}

function turnOn({ id }: Model) {
  return new Promise<void>((resolve) => {
    const isSettled = (status: ModelStatus) => status === 'on' || status === 'error'
    const stop = useViewer.subscribe((state) => {
      if (!isSettled(state.models[id])) return
      stop()
      resolve()
    })
    useViewer.getState().setModelStatus(id, 'loading')
  })
}

/** Leaves everything as in the link of the address, if there is one. */
export async function openLink(viewer: Viewer) {
  const view = readLink(location.hash)
  if (!view) return
  const wanted = models.filter((_, i) => view.models.includes(i))
  await Promise.all(wanted.filter((model) => model !== mainModel).map(turnOn))
  if (!wanted.includes(mainModel)) useViewer.getState().setModelStatus(mainModel.id, 'off')

  // Ids mean something else in another version of the models. The rest of the link still works.
  const isSame = view.version === version
  if (isSame && (view.element || view.isolated || view.colorBy || Object.keys(view.hidden).length)) {
    await Promise.all(wanted.map((model) => useElementLists.getState().load(model)))
  }
  await viewer.addSections(view.sections)

  const on = useViewer.getState().models
  const storeyId = view.storey === null ? null : (storeyIds[view.storey] ?? null)
  const visibility = isSame ? readVisibility(view) : ALL_VISIBLE
  const selection = isSame ? readSelection(view, visibility) : null
  const fromTree = selection !== null && view.element!.fromTree
  useViewer.setState({
    storeyId: storeysOf(on).some(({ id }) => id === storeyId) ? storeyId : null,
    isOrthographic: view.isOrthographic,
    style: view.style,
    colorBy: view.style === 'wireframe' ? null : view.colorBy,
    visibility,
    areSectionsHidden: view.areSectionsHidden,
    selection,
    fromTree,
    ...(selection && { tab: fromTree ? 'tree' : 'properties' }),
  })
  // Last, because some of those changes move the camera.
  await viewer.setCamera(view.camera)
}

function readVisibility({ isolated, hidden }: SharedView): Visibility {
  const unpack = (packed: Record<number, string>) =>
    Object.fromEntries(
      Object.entries(packed).flatMap(([i, ids]) => {
        const model = models[Number(i)]
        return model ? [[model.id, unpackIds(ids, idsOf(listOf(model)))]] : []
      }),
    )
  return { isolated: isolated && unpack(isolated), hidden: unpack(hidden) }
}

function readSelection({ element }: SharedView, visibility: Visibility) {
  const model = element && models[element.model]
  if (!model) return null
  const { localId } = element
  const list = listOf(model)
  const ref = list.find((item) => item.ref.localId === localId)?.ref
  if (ref) return isVisible(visibility, ref) ? ref : null
  // A flight of stairs is picked in the model, but it is not in the list.
  const isDrawn = idsOf(list).includes(localId) && isDrawnVisible(visibility, model.id, localId)
  return isDrawn ? { modelId: model.id, localId } : null
}
