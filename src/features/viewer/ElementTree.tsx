import {
  CaretRightIcon,
  EyeSlashIcon,
  MagnifyingGlassIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isEverythingVisible, isVisible } from '@/engine/visibility'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { cn } from '@/lib/utils'
import { ListError } from './ListError'
import { RowActions } from './RowActions'
import { buildTree, elementKey, findPath, refsOf, search, visibleRows, type TreeRow } from './treeRows'
import { storeysOf, useViewer } from './store'
import { useActiveElements } from './useActiveElements'

/** Every element of the models that are on, with a search box. */
export function ElementTree() {
  const t = useMessages()
  const models = useViewer((state) => state.models)
  const selection = useViewer((state) => state.selection)
  const { query, open, limits } = useViewer((state) => state.tree)
  const { setQuery, openPath } = useViewer.getState()
  const input = useRef<HTMLInputElement>(null)
  const number = new Intl.NumberFormat(usePreferences((state) => state.locale))

  const { active, elements, failed, pending } = useActiveElements()
  const searching = query.trim() !== ''

  const found = useMemo(() => search(elements, query, t), [elements, query, t])
  const tree = useMemo(() => {
    const storeys = storeysOf(models)
    return buildTree(found, t, active.map(({ id, discipline }) => ({ id, name: t[discipline], storeys })))
  }, [found, t, active, models])
  const rows = useMemo(
    () => visibleRows(tree, open, limits, searching),
    [tree, open, limits, searching],
  )

  // Something chosen in the model is shown in its place in the tree.
  useEffect(() => {
    if (!selection || useViewer.getState().fromTree) return
    const path = findPath(tree, elementKey(selection))
    if (path) openPath(path)
  }, [selection, tree, openPath])

  function clear() {
    setQuery('')
    input.current?.focus()
  }

  return (
    <>
      {/* The negative margin covers the padding above, where rows would show while scrolling. */}
      <div className="sticky -top-1.5 z-10 -mx-1.5 -mt-1.5 bg-popover p-1.5">
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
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
            placeholder={t.searchBuilding}
            aria-label={t.searchBuilding}
            autoComplete="off"
            spellCheck={false}
            className="px-8 pointer-coarse:h-11 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={clear}
              aria-label={t.clearSearch}
              className="absolute top-1/2 right-0.5 -translate-y-1/2 active:not-aria-[haspopup]:-translate-y-1/2 pointer-coarse:size-10"
            >
              <XIcon />
            </Button>
          )}
        </div>
      </div>

      <p role="status" className={cn('px-2 pb-1 text-xs text-muted-foreground', !searching && !pending && 'sr-only')}>
        {pending ? t.listLoading : searching && found.length > 0 ? t.results(number.format(found.length), found.length) : ''}
      </p>
      {rows.length > 0 && <Tree rows={rows} selected={selection && elementKey(selection)} />}
      {searching && !pending && found.length === 0 && failed.length === 0 && (
        <div className="px-2 pb-2">
          <p>{t.noResults(query.trim())}</p>
          <p className="mt-1 text-muted-foreground">{t.noResultsHelp}</p>
        </div>
      )}
      <ListError failed={failed} />
    </>
  )
}

const findRow = (list: HTMLElement | null, key: string) =>
  list?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)

/** One stop for the Tab key; the arrows move inside, as in any file tree. */
function Tree({ rows, selected }: { rows: TreeRow[]; selected: string | null }) {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale])
  const toggle = useViewer((state) => state.toggleNode)
  const showMore = useViewer((state) => state.showMore)
  const selectFromTree = useViewer((state) => state.selectFromTree)
  const visibility = useViewer((state) => state.visibility)
  const menuRow = useViewer((state) => state.menu.row)
  const { openMenu } = useViewer.getState()
  const list = useRef<HTMLUListElement>(null)
  const [current, setCurrent] = useState<string | null>(null)
  const keys = new Set(rows.map(({ node }) => node.key))
  const active = [current, selected].find((key) => key && keys.has(key)) ?? rows[0].node.key
  const hidden = useMemo(() => {
    if (isEverythingVisible(visibility)) return new Set<string>()
    const isHidden = ({ node, more }: TreeRow) => !more && !refsOf(node).some((ref) => isVisible(visibility, ref))
    return new Set(rows.filter(isHidden).map(({ node }) => node.key))
  }, [rows, visibility])
  const isSelectedShown = selected !== null && keys.has(selected)

  useEffect(() => {
    if (isSelectedShown) findRow(list.current, selected!)?.scrollIntoView({ block: 'nearest' })
  }, [selected, isSelectedShown])

  function activate(row: TreeRow) {
    if (row.more) {
      // This row is about to move down, so stay on the first of the new ones.
      const position = rows.indexOf(row)
      showMore(row.parent!)
      requestAnimationFrame(() => (list.current?.children[position] as HTMLElement | undefined)?.focus())
    } else if (row.node.element) selectFromTree(row.node.element.ref, row.node.element.storeyId)
    else toggle(row.node.key, !row.open)
  }

  function openRowMenu(element: Element, row: TreeRow, at?: { x: number; y: number }) {
    if (row.more) return
    const { left, bottom } = element.getBoundingClientRect()
    openMenu(at ?? { x: left + 24, y: bottom }, refsOf(row.node), row.node.key)
  }

  function onKeyDown(event: KeyboardEvent, row: TreeRow, i: number) {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault()
      openRowMenu(event.currentTarget, row)
      return
    }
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
    <ul ref={list} role="tree" aria-label={t.tabs.tree}>
      {rows.map((row, i) => {
        const { node, level, more } = row
        const isGroup = node.children.length > 0
        const isHidden = hidden.has(node.key)
        return (
          <li
            key={node.key}
            data-key={node.key}
            data-menu={node.key === menuRow || undefined}
            role="treeitem"
            aria-level={level}
            aria-posinset={row.position}
            aria-setsize={row.siblings}
            aria-expanded={isGroup ? row.open : undefined}
            aria-selected={node.element ? node.key === selected : undefined}
            tabIndex={node.key === active ? 0 : -1}
            onFocus={() => setCurrent(node.key)}
            onClick={() => activate(row)}
            onKeyDown={(event) => onKeyDown(event, row, i)}
            onContextMenu={(event) => {
              event.preventDefault()
              openRowMenu(event.currentTarget, row, { x: event.clientX, y: event.clientY })
            }}
            style={{ paddingLeft: 6 + (level - 1) * 12 }}
            className={cn(
              'group relative flex min-h-7 scroll-my-12 cursor-pointer items-center gap-1.5 rounded-md py-1 pr-2 text-[0.8125rem] leading-5 outline-none select-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11',
              'aria-selected:bg-brand aria-selected:text-brand-foreground',
              level <= 2 && 'font-medium',
              isHidden && 'text-muted-foreground',
            )}
          >
            {isGroup ? (
              <CaretRightIcon className={cn('size-3 shrink-0 text-muted-foreground transition-transform', row.open && 'rotate-90')} />
            ) : (
              <span className="w-3 shrink-0" />
            )}
            <span className={cn('min-w-0 flex-1 wrap-anywhere', more && 'underline underline-offset-4')}>
              {more ? t.showMore(number.format(more)) : node.label}
              {isHidden && <span className="sr-only"> ({t.hiddenRow})</span>}
            </span>
            {isHidden && <EyeSlashIcon aria-hidden className="size-4 shrink-0" />}
            {isGroup && <span className="font-normal text-muted-foreground">{number.format(node.count)}</span>}
            {!more && (
              <RowActions
                getRefs={() => refsOf(node)}
                isHidden={isHidden}
                tabIndex={-1}
                onMenu={(button) => openRowMenu(button, row)}
              />
            )}
          </li>
        )
      })}
    </ul>
  )
}
