import { CompassIcon, InfoIcon, PaletteIcon, StackIcon, TableIcon, TreeStructureIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { DisplayTab } from './DisplayTab'
import { ElementTree } from './ElementTree'
import { ModelsTab } from './ModelsTab'
import { NavigationTab } from './NavigationTab'
import { PropertiesTab } from './PropertiesTab'
import { QuantitiesTab } from './QuantitiesTab'
import type { Tab } from './store'

export const PANEL_ID = 'panel'

export const TABS: { tab: Tab; Icon: typeof InfoIcon; Content: () => ReactNode }[] = [
  { tab: 'navigation', Icon: CompassIcon, Content: NavigationTab },
  { tab: 'properties', Icon: InfoIcon, Content: PropertiesTab },
  { tab: 'tree', Icon: TreeStructureIcon, Content: ElementTree },
  { tab: 'quantities', Icon: TableIcon, Content: QuantitiesTab },
  { tab: 'models', Icon: StackIcon, Content: ModelsTab },
  { tab: 'display', Icon: PaletteIcon, Content: DisplayTab },
]

export const railButtonId = (tab: Tab) => `rail-${tab}`
