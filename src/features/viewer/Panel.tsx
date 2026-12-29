import { ChevronLeft, Copy } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import type { Model } from '@/features/catalog/projects'
import { formatElevation, useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import { CutPanel } from './CutPanel'
import { ElementTree } from './ElementTree'
import { MeasurePanel } from './MeasurePanel'
import { propertiesToText, type ElementProperties, type PropertyValue } from './properties'
import { project, storeysOf, useViewer } from './store'
import type { ViewerStorey } from './storeys'
import { panelTitle as title } from './styles'

/** One panel for everything: the open tool, the selected element, the storey or the building. */
export function Panel() {
  const models = useViewer((state) => state.models)
  const storeyId = useViewer((state) => state.storeyId)
  const selection = useViewer((state) => state.selection)
  const tool = useViewer((state) => state.tool)
  const storey = useMemo(
    () => storeysOf(models).find(({ id }) => id === storeyId),
    [models, storeyId],
  )

  const element = selection && `${selection.modelId}/${selection.localId}`

  return (
    // The key starts each view of the panel scrolled to the top.
    <aside
      key={tool ?? element ?? storeyId}
      className="h-[42svh] shrink-0 overflow-y-auto border-t border-foreground px-4 py-5 lg:h-auto lg:w-80 lg:border-t-0 lg:border-l lg:px-6 lg:py-7"
    >
      {tool === 'measure' ? (
        <MeasurePanel />
      ) : tool === 'cut' ? (
        <CutPanel storey={storey} />
      ) : selection ? (
        <ElementPanel origin={storey?.name} />
      ) : storey ? (
        <StoreyPanel storey={storey} />
      ) : (
        <BuildingPanel />
      )}
    </aside>
  )
}

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right wrap-anywhere">{children}</dd>
    </div>
  )
}

const subtitle = 'mt-7 mb-1 font-bold'

function BuildingPanel() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const failed = useViewer((state) => state.status === 'error')

  return (
    <>
      <h1 className={title}>{project.name[locale]}</h1>
      <p className="mt-2 text-muted-foreground">{project.description[locale]}</p>
      {!failed && (
        <>
          <h2 className={subtitle}>{t.models}</h2>
          <ul>
            {project.models.map((model) => (
              <ModelSwitch key={model.id} model={model} />
            ))}
          </ul>
          <p className="mt-6">{t.hint}</p>
          <h2 className={subtitle}>{t.elements}</h2>
          <ElementTree />
        </>
      )}
      <p className="mt-6 text-sm text-muted-foreground">
        {t.source}:{' '}
        <a
          href={project.credit.url}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-primary"
        >
          {project.credit.label}
        </a>
      </p>
    </>
  )
}

function ModelSwitch({ model }: { model: Model }) {
  const t = useMessages()
  const status = useViewer((state) => state.models[model.id])
  const ready = useViewer((state) => state.status === 'ready')
  const setModelStatus = useViewer((state) => state.setModelStatus)

  return (
    <li className="border-b">
      <label className="flex min-h-11 items-center gap-3 py-2.5">
        {t[model.discipline]}
        <span role="status" className="ml-auto text-sm text-muted-foreground">
          {status === 'loading' && t.modelLoading}
        </span>
        <Switch
          checked={status === 'on' || status === 'loading'}
          disabled={!ready || status === 'loading'}
          onCheckedChange={(on) => setModelStatus(model.id, on ? 'loading' : 'off')}
        />
      </label>
      {status === 'error' && (
        <p role="alert" className="pb-2.5 text-sm text-destructive">{t.modelError}</p>
      )}
    </li>
  )
}

function StoreyPanel({ storey }: { storey: ViewerStorey }) {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const hasElements = Object.keys(storey.counts).length > 0

  return (
    <>
      <h1 className={title}>{storey.name}</h1>
      <p className="mt-1 text-muted-foreground">
        {t.height} {formatElevation(storey.elevation, locale)}
      </p>
      {hasElements && <ElementTree storey={storey} />}
      <p className="mt-6">{t.storeyHint}</p>
    </>
  )
}

function ElementPanel({ origin }: { origin: string | undefined }) {
  const t = useMessages()
  const properties = useViewer((state) => state.properties)
  const select = useViewer((state) => state.select)

  return (
    <>
      <Button
        variant="ghost"
        onClick={() => select(null)}
        className="-mt-2 -ml-2 h-11 gap-1 px-2 text-muted-foreground lg:h-8"
      >
        <ChevronLeft />
        {origin ?? t.building}
      </Button>
      {properties ? (
        <ElementDetails properties={properties} />
      ) : (
        <p role="status" className="mt-3 text-muted-foreground">{t.reading}</p>
      )}
    </>
  )
}

function ElementDetails({ properties }: { properties: ElementProperties }) {
  const t = useMessages()
  const { kind, type, isExternal, loadBearing, storey, materials, sets, identification } = properties
  const name = t.kind[kind]
  const heading =
    isExternal === null ? name : isExternal ? t.exteriorKind(name) : t.interiorKind(name)
  const yesNo = (value: boolean) => (value ? t.yes : t.no)
  const groups = [...sets, { name: t.identification, properties: identification }]

  return (
    <>
      <h1 className={`${title} mt-2`}>{heading}</h1>
      <p className="mt-1 text-muted-foreground wrap-anywhere">{type}</p>
      <dl className="mt-4">
        {isExternal !== null && <Row label={t.exterior}>{yesNo(isExternal)}</Row>}
        {loadBearing !== null && <Row label={t.loadBearing}>{yesNo(loadBearing)}</Row>}
        {storey && <Row label={t.level}>{storey}</Row>}
        {materials.length > 0 && <Row label={t.material}>{materials.join(', ')}</Row>}
      </dl>
      <h2 className={subtitle}>{t.ifcData}</h2>
      <Accordion type="multiple" defaultValue={groups.length ? ['0'] : []}>
        {groups.map((group, i) => (
          <AccordionItem key={i} value={String(i)} className="border-b">
            <AccordionTrigger className="min-h-11 items-center rounded-none text-[15px] wrap-anywhere lg:min-h-10">
              {group.name}
            </AccordionTrigger>
            <AccordionContent className="text-[15px]">
              <dl className="pl-4 *:last:border-0">
                {group.properties.map((property, j) => (
                  <Row key={j} label={property.name}>{format(property.value)}</Row>
                ))}
              </dl>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <CopyButton text={propertiesToText(properties)} />
    </>
  )
}

/** IFC values are shown as authored; only long decimals are shortened. */
const format = (value: PropertyValue) =>
  typeof value === 'number' ? String(Number(value.toFixed(4))) : String(value)

function CopyButton({ text }: { text: string }) {
  const t = useMessages()
  const [result, setResult] = useState<'copied' | 'copyError' | null>(null)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setResult('copied')
    } catch {
      setResult('copyError')
    }
    setTimeout(() => setResult(null), 2000)
  }

  return (
    <Button variant="outline" onClick={copy} className="mt-6 h-11 gap-2 border-foreground px-3.5 dark:border-foreground">
      <Copy />
      <span aria-live="polite">{result ? t[result] : t.copy}</span>
    </Button>
  )
}
