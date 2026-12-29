/**
 * Elements of one model, as written by `scripts/build-models.ts`.
 * It is a separate download, so it uses short rows and does not repeat the type names.
 */
export interface ElementFile {
  /** IFC category and authored name, without the tag. */
  types: [category: string, name: string][]
  materials: string[]
  /**
   * `type` and `storey` are positions in `types` and in the storeys of the model.
   * `material` is a position in `materials`, or -1. `external` is 1, 0, or -1 when the IFC does not say.
   * `area`, in m², and `volume`, in m³, are 0 when they have no meaning or belong to other elements.
   * `parts` appears only in elements without geometry of their own, like a stair made of flights.
   */
  elements: [
    localId: number,
    type: number,
    storey: number,
    tag: string,
    material: number,
    external: number,
    area: number,
    volume: number,
    parts?: number[],
  ][]
}

/** Surroundings (terrain, trees, cars) and rebar: they hide the building or sit inside it. */
export const HIDDEN = /^IFC(SITE|BUILDINGELEMENTPROXY|REINFORCINGBAR)$/
