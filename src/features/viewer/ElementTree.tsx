import { ChevronRight, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { cn } from '@/lib/utils'
import { useElementLists, type ListedElement } from './elementList'
import { buildTree, search, visibleRows, type TreeRow } from './treeRows'
import { project, storeysOf, useViewer } from './store'
import type { ViewerStorey } from './storeys'

/** Search box and tree with the elements of one storey, or of the whole building. */
export function ElementTree({ storey }: { storey?: ViewerStorey }) {
  const t = useMessages()
  const ready = useViewer((state) => state.status === 'ready')
  const models = useViewer((state) => state.models)
  const { query, open, limits } = useViewer((state) => state.tree)
  const setQuery = useViewer((state) => state.setQuery)
  const setStorey = useViewer((state) => state.setStorey)
  const lists = useElementLists((state) => state.lists)
  const load = useElementLists((state) => state.load)
  const input = useRef<HTMLInputElement>(null)
  const number = new Intl.NumberFormat(usePreferences((state) => state.locale))

  const active = useMemo(() => project.models.filter(({ id }) => models[id] === 'on'), [models])
  useEffect(() => {
    // The 3D model goes first; a failed list waits for the visitor to try again.
    if (ready) for (const model of active) if (!useElementLists.getState().lists[model.id]) void load(model)
  }, [ready, active, load])

  const failed = active.filter(({ id }) => lists[id] === 'error')
  const pending = active.some(({ id }) => !lists[id] || lists[id] === 'loading')
  const searching = query.trim() !== ''

  const everywhere = useMemo(() => {
    const all = active.flatMap(({ id }): ListedElement[] => {
      const list = lists[id]
      return Array.isArray(list) ? list : []
    })
    return search(all, query, t)
  }, [active, lists, query, t])
  const storeyId = storey?.id
  const found = useMemo(
    () => (storeyId ? everywhere.filter((element) => element.storeyId === storeyId) : everywhere),
    [everywhere, storeyId],
  )
  const tree = useMemo(
    () => buildTree(found, t, storeyId ? undefined : storeysOf(models)),
    [found, t, storeyId, models],
  )
  const rows = useMemo(
    () => visibleRows(tree, open, limits, searching),
    [tree, open, limits, searching],
  )
  const elsewhere = everywhere.length - found.length

  function clear() {
    setQuery('')
    input.current?.focus()
  }

  return (
    <>
      <div className="relative mt-5">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
        <Input
          ref={input}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !query) return
            event.preventDefault()
            clear()
          }}
          placeholder={storey ? t.searchLevel : t.searchBuilding}
          aria-label={storey ? t.searchLevel : t.searchBuilding}
          autoComplete="off"
          spellCheck={false}
          className="h-11 border-foreground pr-11 pl-10 text-base md:text-[15px] dark:border-foreground dark:bg-transparent [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <Button
            variant="ghost"
            size="icon"
            onClick={clear}
            aria-label={t.clearSearch}
            className="absolute inset-y-0 right-0 h-11 w-11"
          >
            <X />
          </Button>
        )}
      </div>

      <p role="status" className={cn('mt-3 text-sm text-muted-foreground', !searching && !pending && 'sr-only')}>
        {pending ? t.listLoading : searching && found.length > 0 ? t.results(number.format(found.length), found.length) : ''}
      </p>
      {rows.length > 0 && <Tree rows={rows} label={storey?.name ?? t.building} />}
      {searching && !pending && found.length === 0 && failed.length === 0 && (
        <div className="mt-1">
          <p>{t.noResults(query.trim())}</p>
          {elsewhere === 0 && <p className="mt-1 text-muted-foreground">{t.noResultsHelp}</p>}
        </div>
      )}
      {storey && searching && !pending && elsewhere > 0 && (
        <Button
          variant="outline"
          onClick={() => setStorey(null)}
          className="mt-4 h-11 border-foreground px-3.5 dark:border-foreground"
        >
          {t.otherLevels(number.format(elsewhere))}
        </Button>
      )}
      {failed.length > 0 && (
        <div role="alert" className="mt-4">
          <p className="text-destructive">{t.listError}</p>
          <Button
            variant="outline"
            onClick={() => failed.forEach((model) => void load(model))}
            className="mt-3 h-11 border-foreground px-3.5 dark:border-foreground"
          >
            {t.retry}
          </Button>
        </div>
      )}
    </>
  )
}

const findRow = (list: HTMLElement | null, key: string) =>
  list?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)

/** One stop for the Tab key; the arrows move inside, as in any file tree. */
function Tree({ rows, label }: { rows: TreeRow[]; label: string }) {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const toggle = useViewer((state) => state.toggleNode)
  const showMore = useViewer((state) => state.showMore)
  const selectFromTree = useViewer((state) => state.selectFromTree)
  const list = useRef<HTMLUListElement>(null)
  const [current, setCurrent] = useState<string | null>(() => useViewer.getState().tree.last)
  const active = rows.some(({ node }) => node.key === current) ? current : rows[0].node.key

  // Coming back from an element, continue from its row.
  useEffect(() => {
    const { last } = useViewer.getState().tree
    if (!last) return
    useViewer.getState().forgetLast()
    const row = findRow(list.current, last)
    row?.scrollIntoView({ block: 'center' })
    row?.focus({ preventScroll: true })
  }, [])

  function activate(row: TreeRow) {
    if (row.more) {
      // This row is about to move down, so stay on the first of the new ones.
      const position = rows.indexOf(row)
      showMore(row.parent!)
      requestAnimationFrame(() => (list.current?.children[position] as HTMLElement | undefined)?.focus())
    } else if (row.node.element) selectFromTree(row.node.element.ref, row.node.element.storeyId)
    else toggle(row.node.key, !row.open)
  }

  function onKeyDown(event: KeyboardEvent, row: TreeRow, i: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const isGroup = row.node.children.length > 0
    let target: string | null | undefined
    switch (event.key) {
      case 'ArrowDown': target = rows[i + 1]?.node.key; break
      case 'ArrowUp': target = rows[i - 1]?.node.key; break
      case 'Home': target = rows[0].node.key; break
      case 'End': target = rows.at(-1)!.node.key; break
      case 'ArrowRight':
        if (isGroup && !row.open) toggle(row.node.key, true)
        else if (isGroup) target = rows[i + 1]?.node.key
        break
      case 'ArrowLeft':
        if (row.open) toggle(row.node.key, false)
        else target = row.parent
        break
      case 'Enter':
      case ' ': activate(row); break
      default: return
    }
    event.preventDefault()
    if (target) findRow(list.current, target)?.focus()
  }

  return (
    <ul ref={list} role="tree" aria-label={label} className="mt-1">
      {rows.map((row, i) => {
        const { node, level, more } = row
        const isGroup = node.children.length > 0
        const endsSection = !rows[i + 1] || rows[i + 1].level === 1
        return (
          <li
            key={node.key}
            data-key={node.key}
            role="treeitem"
            aria-level={level}
            aria-posinset={row.position}
            aria-setsize={row.siblings}
            aria-expanded={isGroup ? row.open : undefined}
            tabIndex={node.key === active ? 0 : -1}
            onFocus={() => setCurrent(node.key)}
            onClick={() => activate(row)}
            onKeyDown={(event) => onKeyDown(event, row, i)}
            style={{ paddingLeft: (level - 1) * 14 }}
            className={cn(
              'group flex min-h-11 cursor-pointer items-center gap-2 border-b py-2 outline-none select-none hover:text-primary focus-visible:relative focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
              level > 1 && 'lg:min-h-9 lg:py-1.5',
              !endsSection && 'border-transparent',
            )}
          >
            {isGroup ? (
              <ChevronRight className={cn('size-4 shrink-0 transition-transform', row.open && 'rotate-90')} />
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <span className={cn('min-w-0 flex-1 wrap-anywhere', more && 'underline underline-offset-4')}>
              {more ? t.showMore(number.format(more)) : node.label}
            </span>
            {isGroup && <span className="font-bold">{number.format(node.count)}</span>}
          </li>
        )
      })}
    </ul>
  )
}
