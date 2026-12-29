import type { MeasureKind } from '@/engine/measure'
import type { Locale } from '../../../models/catalog'

const FORMATS = { length: { digits: 2, unit: ' m' }, area: { digits: 2, unit: ' m²' }, angle: { digits: 1, unit: '°' } }

export function formatMeasure(kind: MeasureKind, value: number, locale: Locale) {
  const { digits, unit } = FORMATS[kind]
  const options = { minimumFractionDigits: digits, maximumFractionDigits: digits }
  return new Intl.NumberFormat(locale, options).format(value) + unit
}
