# BIM Pilot v4

Static IFC viewer built with React, Vite, shadcn/ui and [That Open Engine](https://docs.thatopen.com/intro).
There is no server and no upload: the models ship with the app.

Live at [bim-pilot-v2.carlosalberto.me](https://bim-pilot-v2.carlosalberto.me).

The model fills the screen. A bar of icons at the left opens a floating panel with five views: levels (each one opens its 2D plan), IFC properties of the selected element, the element tree with search, the loaded models, and the visual style of the 3D model (shaded, with edges, with shadows, conceptual, hidden line, x-ray or wireframe).
The bar at the bottom measures lengths, areas and angles, makes sections, changes between perspective and orthographic, fits the building and shows a grid.
Elements can be hidden or isolated from the tree, or with a right click in the model (a long press on touch).
The 3D model can be coloured by category, level, material, or exterior and interior, with a legend.
A menu moves the camera to the front, back, sides, top or isometric view, without perspective.
“Copy link” gives an address that opens the same view: camera, level, models, style, colours, sections, selected element and what is hidden.
A table adds up the number, area and volume of what is visible, and can be downloaded as CSV.
A section starts with a double click on a face. It can then be dragged by its arrow, flipped, hidden or deleted.

## Structure

| Folder | What it holds |
| --- | --- |
| `models/` | Source models and the hand-written catalogue |
| `scripts/` | IFC to `.frag` conversion |
| `src/engine/` | The 3D engine on top of That Open. It does not know about React and loads on demand |
| `src/features/viewer/` | Viewer state, storeys, element tree, IFC properties and interface. `useEngine.ts` connects it to the engine |
| `src/features/preferences/` | Theme, language and texts |

## Development

Requires Node 22.18 or later.
`three` is pinned to 0.187 because `@thatopen/components-front` 3.6 does not build with 0.188.

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds the models if needed and starts Vite |
| `npm run build` | Static site in `dist/` |
| `npm run preview` | Serves `dist/` |
| `npm test` | Tests |
| `npm run lint` | ESLint |
| `npm run models:build` | Converts the models (`-- --force` rebuilds all) |

## Adding a model

1. Put the `.ifc` (or a converted `.frag`) in `models/sources/`.
2. Add it to `models/catalog.ts`.
3. Run `npm run models:build`.

The script writes `public/models/*.frag`, a `.json` next to each one with its list of elements (for the tree and the search), and `src/generated/models.json`. They are generated, so they are not in Git.

## Deployment

The site runs on AWS Amplify Gen 3, as the app `bim-pilot-v2` in `eu-north-1`. `amplify.jsonc` has its build settings.
Pushing to GitHub does not deploy. These commands upload the working folder, so commit first:

```bash
aws amplifygen3 deploy                # preview
aws amplifygen3 deploy -e production  # the public site
```

## Credits

The school models come from [That Open Company](https://github.com/ThatOpen/engine_components), whose repository is MIT licensed.
See `models/sources/LICENSE-ThatOpen.txt`.
