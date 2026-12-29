import { DownloadSimpleIcon, RowsIcon } from '@phosphor-icons/react'
import { useMemo } from 'react'
import { Hint } from '@/components/Hint'
import { Button } from '@/components/ui/button'
import { isEverythingVisible } from '@/engine/visibility'
import { useMessages } from '@/features/preferences/messages'
import { usePreferences } from '@/features/preferences/store'
import type { ElementKind } from './elementKinds'
import { ListError } from './ListError'
import { OptionMenu } from './OptionMenu'
import { GROUPINGS, hasArea, quantityRows, toCsv, totalOf, type QuantityRow } from './quantities'
import { project, storeyNames, useViewer } from './store'
import { useActiveElements } from './useActiveElements'

/** Number, area and volume of what is visible, grouped by a property. */
export function QuantitiesTab() {
  const t = useMessages()
  const locale = usePreferences((state) => state.locale)
  const grouping = useViewer((state) => state.grouping)
  const visibility = useViewer((state) => state.visibility)
  const { elements, failed, pending } = useActiveElements()
  const rows = useMemo(
    () => quantityRows(grouping, elements, visibility, [...storeyNames.keys()]),
    [grouping, elements, visibility],
  )
  const total = totalOf(rows)
  const withArea = hasArea(grouping)

  const digits = (count: number) =>
    new Intl.NumberFormat(locale, { minimumFractionDigits: count, maximumFractionDigits: count })
  const whole = digits(0)
  const [area, volume] = [digits(1), digits(2)]
  const show = (value: number | null, format: Intl.NumberFormat) => (value === null ? '–' : format.format(value))

  function label({ value }: QuantityRow) {
    if (value === null) return t.noData
    switch (grouping) {
      case 'kind': return t.kinds[value as ElementKind]
      case 'storey': return storeyNames.get(value) ?? value
      case 'exterior': return value === 'true' ? t.exterior : t.interior
      default: return value
    }
  }

  function download() {
    const heading = [t.propertyNames[grouping], t.elements, ...(withArea ? [t.areaColumn] : []), t.volumeColumn]
    const body = rows.map((row) => [label(row), row.count, ...(withArea ? [row.area] : []), row.volume])
    // Without the mark at the start, Excel reads the accents wrong.
    const file = new Blob(['\uFEFF', toCsv([heading, ...body], locale)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `${project.name[locale]} - ${t.tabs.quantities} - ${t.propertyNames[grouping]}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const number = 'py-1 pl-2 text-right align-top whitespace-nowrap'
  return (
    <>
      <OptionMenu
        label={t.groupBy}
        icon={<RowsIcon className="text-muted-foreground" />}
        value={grouping}
        options={GROUPINGS.map((value) => ({ value, name: t.propertyNames[value] }))}
        onChange={(value) => useViewer.setState({ grouping: value })}
        action={
          <Hint label={t.downloadCsv}>
            <Button
              variant="outline"
              size="icon"
              disabled={pending || !rows.length}
              onClick={download}
              aria-label={t.downloadCsv}
              className="pointer-coarse:size-11"
            >
              <DownloadSimpleIcon />
            </Button>
          </Hint>
        }
      />
      {pending && <p role="status" className="px-2.5 pt-2 text-xs text-muted-foreground">{t.listLoading}</p>}
      {rows.length > 0 && (
        <>
          <table className="mx-2.5 mt-2 text-[0.8125rem] leading-5">
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="py-1 text-left font-medium">{t.propertyNames[grouping]}</th>
                <th scope="col" className={`${number} font-medium`}><abbr title={t.elements} className="no-underline">{t.numberColumn}</abbr></th>
                {withArea && <th scope="col" className={`${number} font-medium`}><abbr title={t.areaColumn} className="no-underline">m²</abbr></th>}
                <th scope="col" className={`${number} font-medium`}><abbr title={t.volumeColumn} className="no-underline">m³</abbr></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-b border-border/60">
                  <th scope="row" className="w-full py-1 text-left font-normal wrap-anywhere">{label(row)}</th>
                  <td className={number}>{whole.format(row.count)}</td>
                  {withArea && <td className={number}>{show(row.area, area)}</td>}
                  <td className={number}>{show(row.volume, volume)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-medium">
              <tr>
                <th scope="row" className="py-1 text-left font-medium">
                  {isEverythingVisible(visibility) ? t.total : t.visibleTotal}
                </th>
                <td className={number}>{whole.format(total.count)}</td>
                {withArea && <td />}
                <td className={number}>{volume.format(total.volume)}</td>
              </tr>
            </tfoot>
          </table>
          <p className="px-2.5 pt-2 pb-1 text-xs text-muted-foreground">{t.quantitiesSource}</p>
        </>
      )}
      {!rows.length && !pending && !failed.length && (
        <p className="px-2.5 py-2 text-muted-foreground">{t.nothingVisible}</p>
      )}
      <ListError failed={failed} />
    </>
  )
}
