import { CheckIcon, CopyIcon, CursorClickIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type ComponentProps } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { useMessages } from '@/features/preferences/messages'
import { propertiesToText, type ElementProperties, type PropertyValue } from './properties'
import { useViewer } from './store'

export function PropertiesTab() {
  const t = useMessages()
  const selection = useViewer((state) => state.selection)
  const properties = useViewer((state) => state.properties)

  if (!selection) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CursorClickIcon />
          </EmptyMedia>
          <EmptyTitle>{t.noSelection}</EmptyTitle>
          <EmptyDescription>{t.noSelectionHelp}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }
  if (!properties) return <p role="status" className="px-2.5 py-2 text-muted-foreground">{t.reading}</p>
  return <ElementDetails properties={properties} />
}

function ElementDetails({ properties }: { properties: ElementProperties }) {
  const t = useMessages()
  const { kind, type, isExternal, loadBearing, storey, materials, sets, identification } = properties
  // Kept by name, so that a group stays closed from one element to the next.
  const [closed, setClosed] = useState<string[]>([])

  const yesNo = (value: boolean) => (value ? t.yes : t.no)
  const general = [
    isExternal !== null && { name: t.exterior, value: yesNo(isExternal) },
    loadBearing !== null && { name: t.loadBearing, value: yesNo(loadBearing) },
    storey !== null && { name: t.level, value: storey },
    materials.length > 0 && { name: t.material, value: materials.join(', ') },
  ].filter((property) => property !== false)
  const groups = [
    { id: 'general', name: t.general, properties: general },
    { id: 'identification', name: t.identification, properties: identification },
    ...sets.map((set) => ({ id: `set/${set.name}`, ...set })),
  ].filter((group) => group.properties.length > 0)

  return (
    <>
      <header className="flex items-start gap-2 px-2.5 py-1.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-base leading-snug font-semibold">{t.kind[kind]}</h3>
          <p className="text-muted-foreground wrap-anywhere">{type}</p>
        </div>
        <CopyButton text={propertiesToText(properties)} variant="outline" size="sm" className="pointer-coarse:h-10">
          {t.copyAll}
        </CopyButton>
      </header>
      <Accordion
        type="multiple"
        value={groups.map(({ id }) => id).filter((id) => !closed.includes(id))}
        onValueChange={(open) => {
          const ids = groups.map(({ id }) => id)
          setClosed([...closed.filter((id) => !ids.includes(id)), ...ids.filter((id) => !open.includes(id))])
        }}
      >
        {groups.map((group, i) => (
          <AccordionItem key={`${group.id}/${i}`} value={group.id} className="border-t not-last:border-b-0">
            <AccordionTrigger className="px-2.5 py-2 wrap-anywhere pointer-coarse:py-3">
              {group.name}
            </AccordionTrigger>
            <AccordionContent className="h-auto pb-1.5">
              <dl>
                {group.properties.map((property, j) => (
                  <Property key={j} {...property} />
                ))}
              </dl>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </>
  )
}

/** The copy button only shows on hover, but its place is reserved so that nothing moves. */
function Property({ name, value }: { name: string; value: PropertyValue }) {
  const t = useMessages()
  return (
    <div className="group/property grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_1.5rem] items-start gap-x-2 rounded-md py-0.5 pr-0.5 pl-2.5 text-[0.8125rem] leading-5 hover:bg-muted focus-within:bg-muted pointer-coarse:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_2.5rem]">
      <dt className="py-0.5 text-muted-foreground wrap-anywhere">{name}</dt>
      <dd className="contents">
        <span className="py-0.5 wrap-anywhere">{format(value)}</span>
        <CopyButton
          text={String(value)}
          variant="ghost"
          size="icon-xs"
          aria-label={`${t.copy}: ${name}`}
          title={t.copy}
          className="opacity-0 group-hover/property:opacity-100 hover:bg-foreground/10 focus-visible:opacity-100 dark:hover:bg-foreground/15 pointer-coarse:size-10 pointer-coarse:opacity-100"
        />
      </dd>
    </div>
  )
}

/** IFC values are shown as authored; only long decimals are shortened. */
const format = (value: PropertyValue) =>
  typeof value === 'number' ? String(Number(value.toFixed(4))) : String(value)

function CopyButton({ text, children, ...props }: ComponentProps<typeof Button> & { text: string }) {
  const t = useMessages()
  const [result, setResult] = useState<'copied' | 'copyError' | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    let next: typeof result = 'copied'
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      next = 'copyError'
    }
    setResult(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setResult(null), 1500)
  }

  return (
    <Button onClick={copy} {...props}>
      {result === 'copied' ? <CheckIcon /> : result === 'copyError' ? <XIcon /> : <CopyIcon />}
      {children}
      <span role="status" className="sr-only">{result && t[result]}</span>
    </Button>
  )
}
