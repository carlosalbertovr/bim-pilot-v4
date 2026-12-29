import type { ItemData } from '@thatopen/fragments'
import { describe, expect, it } from 'vitest'
import { parseProperties, propertiesToText } from './properties'

const v = (value: unknown) => ({ value }) as ItemData[string]

// Trimmed from the school's wall 157694.
const wall: ItemData = {
  _category: v('IFCWALLSTANDARDCASE'),
  _guid: v('2UMN_OQKrAshZl3dHPujxE'),
  Name: v('Muro básico:Interior - 138mm Partition (1-hr):157694'),
  Tag: v('157694'),
  ContainedInStructure: [{ _category: v('IFCBUILDINGSTOREY'), Name: v('02 - Floor') }],
  HasAssociations: [
    {
      _category: v('IFCMATERIALLAYERSETUSAGE'),
      ForLayerSet: [
        { _category: v('IFCMATERIALLAYERSET'), LayerSetName: v('Muro básico:Interior - 138mm Partition (1-hr)') },
      ],
    },
  ],
  IsDefinedBy: [
    { Name: v('Pset_Empty'), HasProperties: [] },
    { Name: v('Pset_QuantityTakeOff'), HasProperties: [{ Name: v('Reference'), NominalValue: v('Interior') }] },
    {
      Name: v('Pset_WallCommon'),
      HasProperties: [
        { Name: v('IsExternal'), NominalValue: v(false) },
        { Name: v('LoadBearing'), NominalValue: v(false) },
      ],
    },
  ],
}

describe('parseProperties', () => {
  const properties = parseProperties(wall)

  it('reads the essentials', () => {
    expect(properties).toMatchObject({
      kind: 'wall',
      type: 'Interior - 138mm Partition (1-hr)',
      storey: '02 - Floor',
      isExternal: false,
      loadBearing: false,
      materials: ['Interior - 138mm Partition (1-hr)'],
    })
  })

  it('puts the common set first and drops empty ones', () => {
    expect(properties.sets.map(({ name }) => name)).toEqual(['Pset_WallCommon', 'Pset_QuantityTakeOff'])
  })

  it('keeps unknown facts unknown', () => {
    const bare = parseProperties({ _category: v('IFCPUMP') })
    expect(bare).toMatchObject({ kind: 'other', isExternal: null, loadBearing: null, storey: null, sets: [] })
  })

  it('copies the IFC names and values', () => {
    expect(propertiesToText(properties)).toContain('Pset_WallCommon\n  IsExternal: false')
  })
})
