import { useEffect, type RefObject } from 'react'
import type { Insets } from '@/engine/framing'
import type { Viewer, ViewState } from '@/engine/Viewer'
import { usePreferences, type Theme } from '@/features/preferences/store'
import { colorGroups, modelColors } from './coloring'
import { elementsOf, loadMissing, useElementLists } from './elementList'
import { parseProperties } from './properties'
import { openLink } from './share'
import { mainModel, project, storeysOf, useViewer } from './store'
import { isEverythingVisible } from '@/engine/visibility'
import { CUT_ABOVE_FLOOR } from './storeys'

const systemDark = matchMedia('(prefers-color-scheme: dark)')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

const resolveTheme = (theme: Theme) =>
  theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : theme

function currentView(): ViewState {
  const { models, storeyId } = useViewer.getState()
  const storey = storeysOf(models).find(({ id }) => id === storeyId)
  if (!storey) return { plan: false, cutAt: null }
  return { plan: true, cutAt: storey.isCut ? storey.elevation + CUT_ABOVE_FLOOR : null }
}

const isDesktop = matchMedia('(width >= 64rem)')

/** Space the floating interface takes from the canvas. */
function readInsets(container: HTMLElement): Insets {
  const { top, bottom, left } = container.getBoundingClientRect()
  const sidebar = document.querySelector('[data-sidebar]')?.getBoundingClientRect()
  const dock = document.querySelector('[data-dock]')?.getBoundingClientRect()
  return {
    top: 0,
    right: 0,
    left: isDesktop.matches && sidebar ? sidebar.right - left : 0,
    bottom: Math.max(0, bottom - Math.max(dock?.top ?? bottom, top)),
  }
}

/** The one on the page, for what is outside the canvas. */
export const engine: { current: Viewer | null } = { current: null }

/** Starts the 3D engine in `container` and keeps it in step with the stores. */
export function useEngine(container: RefObject<HTMLDivElement | null>) {
  const attempt = useViewer((state) => state.attempt)

  useEffect(() => {
    const element = container.current
    if (!element) return
    let active = true
    let viewer: Viewer | null = null
    const cleanups: (() => void)[] = []

    const fail = (error: unknown) => {
      if (!active) return
      console.error(error)
      useViewer.setState({ status: 'error' })
    }

    async function start(host: HTMLDivElement) {
      const { Viewer } = await import('@/engine/Viewer')
      if (!active) return
      const instance = new Viewer(host, resolveTheme(usePreferences.getState().theme))
      viewer = instance
      engine.current = instance
      instance.getInsets = () => readInsets(host)

      await instance.load(
        mainModel.id,
        mainModel.url,
        (progress) => active && useViewer.setState({ progress }),
        mainModel.bytes,
      )
      await instance.setVisible(mainModel.id, true)
      await instance.fit(false)
      if (!active) return

      instance.onPick = (selection) => useViewer.getState().select(selection)
      instance.onMenu = (element, x, y) => useViewer.getState().openModelMenu({ x, y }, element)
      instance.onSectionAdded = (id) => useViewer.getState().addSection(id)
      instance.onSectionPicked = (id) => useViewer.getState().activateSection(id)
      cleanups.push(connect(instance))
      // A link that fails still leaves the building on the screen.
      await openLink(instance).catch(console.error)
      if (active) useViewer.setState({ status: 'ready' })
    }

    start(element).catch(fail)

    return () => {
      active = false
      for (const cleanup of cleanups) cleanup()
      viewer?.dispose()
      engine.current = null
    }
  }, [attempt, container])

  // The same page may be given another link.
  useEffect(() => {
    const reload = () => location.reload()
    addEventListener('hashchange', reload)
    return () => removeEventListener('hashchange', reload)
  }, [])

  return engine
}

function connect(viewer: Viewer) {
  let connected = true
  const report = (error: unknown) => connected && console.error(error)

  /** Nothing moves while a link is being opened. */
  const animates = () => useViewer.getState().status === 'ready' && !reducedMotion.matches

  const applyTheme = () =>
    viewer.setTheme(resolveTheme(usePreferences.getState().theme)).catch(report)

  const readSelection = async () => {
    const { selection, fromTree } = useViewer.getState()
    void viewer.select(selection, fromTree).catch(report)
    if (!selection) return
    if (fromTree) void viewer.reveal(selection, animates()).catch(report)
    const item = await viewer.getItem(selection)
    if (item && connected && useViewer.getState().selection === selection) {
      useViewer.setState({ properties: parseProperties(item) })
    }
  }

  const loadModel = async (id: string) => {
    const model = project.models.find((candidate) => candidate.id === id)!
    try {
      await viewer.load(id, model.url, () => {}, model.bytes)
      if (!connected) return
      // The visitor may have turned it off while it was downloading.
      if (useViewer.getState().models[id] === 'loading') useViewer.getState().setModelStatus(id, 'on')
    } catch (error) {
      report(error)
      if (connected) useViewer.getState().setModelStatus(id, 'error')
    }
  }

  const applyColors = () => {
    const { colorBy, models } = useViewer.getState()
    if (!colorBy) return void viewer.setColors(null).catch(report)
    const active = project.models.filter(({ id }) => models[id] === 'on')
    loadMissing(active)
    const elements = elementsOf(active, useElementLists.getState().lists)
    viewer.setColors(modelColors(colorGroups(colorBy, elements, project.models))).catch(report)
  }

  const unsubscribeViewer = useViewer.subscribe((state, previous) => {
    if (state.models !== previous.models) {
      for (const [id, status] of Object.entries(state.models)) {
        if (status === previous.models[id]) continue
        if (status === 'loading') void loadModel(id)
        else viewer.setVisible(id, status === 'on').catch(report)
      }
    }
    if (
      state.storeyId !== previous.storeyId ||
      state.models !== previous.models
    ) {
      viewer.setView(currentView(), animates()).catch(report)
    }
    if (state.visibility !== previous.visibility) viewer.setVisibility(state.visibility).catch(report)
    if (state.visibility !== previous.visibility || state.models !== previous.models) {
      // A link needs the lists to say what is hidden, and copying cannot wait for them.
      if (!isEverythingVisible(state.visibility)) loadMissing(project.models.filter(({ id }) => state.models[id] === 'on'))
    }
    if (state.colorBy !== previous.colorBy || (state.colorBy && state.models !== previous.models)) applyColors()
    if (state.style !== previous.style) viewer.setStyle(state.style).catch(report)
    if (state.isOrthographic !== previous.isOrthographic) {
      viewer.setProjection(state.isOrthographic).catch(report)
    }
    if (state.grid !== previous.grid) viewer.setGrid(state.grid)
    if (state.sections !== previous.sections) {
      const gone = previous.sections.filter((id) => !state.sections.includes(id))
      if (gone.length) viewer.removeSections(gone).catch(report)
    }
    if (state.tool !== previous.tool || state.areSectionsHidden !== previous.areSectionsHidden) {
      const editing = state.tool === 'section'
      viewer.setSections({ hidden: state.areSectionsHidden, editing }).catch(report)
    }
    if (state.selection !== previous.selection) readSelection().catch(report)
  })
  const unsubscribeLists = useElementLists.subscribe(() => {
    if (useViewer.getState().colorBy) applyColors()
  })
  const unsubscribePreferences = usePreferences.subscribe((state, previous) => {
    if (state.theme !== previous.theme) void applyTheme()
  })
  systemDark.addEventListener('change', applyTheme)
  void applyTheme()

  return () => {
    connected = false
    unsubscribeViewer()
    unsubscribeLists()
    unsubscribePreferences()
    systemDark.removeEventListener('change', applyTheme)
  }
}
