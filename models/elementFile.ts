/**
 * Elements of one model, as written by `scripts/build-models.ts`.
 * It is a separate download, so it uses short rows and does not repeat the type names.
 */
export interface ElementFile {
  /** IFC category and authored name, without the tag. */
  types: [category: string, name: string][]
  /**
   * `type` and `storey` are positions in `types` and in the storeys of the model.
   * `parts` appears only in elements without geometry of their own, like a stair made of flights.
   */
  elements: [localId: number, type: number, storey: number, tag: string, parts?: number[]][]
}

/** Surroundings (terrain, trees, cars) and rebar: they hide the building or sit inside it. */
export const HIDDEN = /^IFC(SITE|BUILDINGELEMENTPROXY|REINFORCINGBAR)$/
