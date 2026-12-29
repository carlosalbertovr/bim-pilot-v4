---
version: 1
slug: "src-app-tsx"
primary_target: "src/App.tsx"
related_targets: ["src/features/viewer/Panel.tsx","src/features/viewer/ViewerCanvas.tsx","src/features/viewer/StoreyNav.tsx","src/components/layout/Header.tsx"]
---

# IFC viewer

Mode: operate. Audience: people evaluating Carlos's work, desktop first.

## Direction contract

THESIS: The building is read storey by storey, like a set of drawings. It refuses the usual dark CAD shell with a tree on the left and an icon ribbon.

OWN-WORLD: Architect's drawing. White paper, black ink, one teal reserved for what is active or selected. Archivo, square corners, 1px ink rules, no shadows. Dark theme inverts paper and ink.

STORY: The visitor sees the whole building at once, opens a storey, gets a real plan with solid walls, selects a part and reads what it is in plain words before the raw IFC data.

FIRST VIEWPORT: 64px header with storeys as tabs. The building fills the area below, uncut, with no overlay except one toolbar bottom-left. A 320px panel on the right, behind an ink rule, names the building and offers its two models. The storey tabs are the primary action.

FORM: "Plano de arquitecto", the user's pick from the decision round. seed:2cba28814a776d14. Signature interaction: a storey tab turns the 3D building into its drawn plan; "Open in 3D" keeps the same cut in perspective.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
