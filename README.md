# BIM Pilot v4

Static IFC viewer built with React, Vite, shadcn/ui and [That Open Engine](https://docs.thatopen.com/intro).
There is no server and no upload: the models ship with the app.

It shows the building in 3D, a drawn plan of each storey, the same storey cut open in 3D, and the IFC data of any selected element.
It measures lengths, areas and angles, sticking to corners and edges, and cuts the building with a section you can move.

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

## Credits

The school models come from [That Open Company](https://github.com/ThatOpen/engine_components), whose repository is MIT licensed.
See `models/sources/LICENSE-ThatOpen.txt`.
