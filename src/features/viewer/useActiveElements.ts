import { useEffect, useMemo } from 'react'
import { elementsOf, loadMissing, useElementLists } from './elementList'
import { project, useViewer } from './store'

/** Elements of the models that are on. Downloads their lists the first time. */
export function useActiveElements() {
  const ready = useViewer((state) => state.status === 'ready')
  const models = useViewer((state) => state.models)
  const lists = useElementLists((state) => state.lists)
  const active = useMemo(() => project.models.filter(({ id }) => models[id] === 'on'), [models])
  // The 3D model goes first.
  useEffect(() => {
    if (ready) loadMissing(active)
  }, [ready, active])

  return {
    active,
    elements: useMemo(() => elementsOf(active, lists), [active, lists]),
    failed: active.filter(({ id }) => lists[id] === 'error'),
    pending: active.some(({ id }) => !lists[id] || lists[id] === 'loading'),
  }
}
