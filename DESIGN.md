---
name: BIM Pilot
description: A professional IFC viewer with a floating, neutral interface over the model.
colors:
  background: "oklch(1 0 0)"
  background-dark: "oklch(0.145 0 0)"
  foreground: "oklch(0.145 0 0)"
  foreground-dark: "oklch(0.985 0 0)"
  primary: "oklch(0.205 0 0)"
  primary-dark: "oklch(0.922 0 0)"
  muted: "oklch(0.97 0 0)"
  muted-dark: "oklch(0.269 0 0)"
  muted-foreground: "oklch(0.52 0 0)"
  muted-foreground-dark: "oklch(0.708 0 0)"
  border: "oklch(0.922 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
  destructive-dark: "oklch(0.704 0.191 22.216)"
  brand: "#046666"
  brand-dark: "#3fb3b0"
  viewport: "#f1f1f1"
  viewport-dark: "#101010"
typography:
  title:
    fontFamily: "'Geist Variable', sans-serif"
    fontSize: "16px"
    fontWeight: 600
  body:
    fontFamily: "'Geist Variable', sans-serif"
    fontSize: "14px"
    fontWeight: 400
  row:
    fontFamily: "'Geist Variable', sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.54
  button-small:
    fontFamily: "'Geist Variable', sans-serif"
    fontSize: "0.8rem"
    fontWeight: 500
  caption:
    fontFamily: "'Geist Variable', sans-serif"
    fontSize: "12px"
    fontWeight: 400
rounded:
  md: "8px"
  lg: "10px"
  xl: "14px"
spacing:
  bar: "4px"
  panel: "6px"
  edge: "8px"
  edge-lg: "12px"
---

# Design System: BIM Pilot

## Overview

The model fills the screen and the interface floats over it, as in the tools a BIM professional uses every day. The interface is neutral so that the only colours are those of the building and one teal, which marks what the visitor is working on.

## Colors

The tokens are the neutral theme of shadcn, in light and dark, without changes. Three are ours:

- **Brand teal** (`brand`): what is selected, measured or cut, in the model and in the panel. Never a button.
- **Text on teal** (`brand-foreground`).
- **Viewport** (`viewport`): the grey behind the model, so that white panels stand out.

A tool that is on uses `primary`. Deleting uses the `destructive` button.
The colours of the model live in `src/engine/appearance.ts`; the teal there must match `brand`.

## Typography

Geist Sans for everything, with equal-width figures. 14px for controls, 13px for tree and property rows, 12px for captions and help. The kind of the selected element is the only 16px title.

## Layout

- **Top bar:** 44px. Logo, project, copy link, language and theme. Nothing else.
- **Rail:** a 48px column of icons at the left edge: Navigation, Properties, Tree, Quantities, Models and Display. Each one changes the panel; the icon of the open one closes it.
- **Panel:** 320px, floating beside the rail, with its title and a close button. It is as tall as its content, up to the height of the screen, and scrolls inside. When it is closed, selecting in the model does not open it.
- **Bar:** at the bottom centre, only icons. Measure opens a menu; the button then shows what is being measured. Only two notices appear above the bar: something is hidden or isolated, and there are sections. No instructions float over the model: they go in tooltips and menus.
- **Footer:** one line of 12px text. Copyright at the left, source of the models at the right.
- **Below 1024px:** the rail becomes a row at the bottom edge, with the panel above it at 42% of the height, and the bar above both. Below 1280px the bar is centred beside the open panel.

**Visual styles** (Display) only change the 3D model; a plan is always a drawing, so choosing a style there returns to 3D. Their colours are in `src/engine/appearance.ts`. Hidden line, x-ray and wireframe follow the theme; the others look the same in both. The selected element is always solid.

**Colour by property** (Display, below the styles) replaces the colours of the style in 3D. There are seven, in a fixed order that neighbours can be told apart in with any colour vision; none is blue-green, the colour of the selection. What does not fit is mid grey (“Other”), and what the IFC does not say is light grey (“No data”). A value keeps its colour when models are turned on or off. Each row of the legend can be hidden or isolated, like a tree row. A wireframe has no surfaces, so it excludes colours. Only offer properties that are filled in for most elements.

**Quantities:** a table of what is visible, grouped by category, type, level, material, or exterior and interior. Area and volume come from the geometry when the models are built, and a test compares them with those in the IFC. Area is what is measured on site (a floor from above, one side of a wall), and is only shown by category and type, because adding walls to floors means nothing. A dash means it has no meaning or is counted in another row. The CSV has the rows on screen.

**Ghost:** choosing an element in the tree fades the rest of the 3D model, its cuts and edges, whatever the style, until the element is deselected or another one is picked in the model. Plans do not fade.

**Hide and isolate:** the icons of a tree row, shown on hover, or the menu of a right click in the tree or the model. On touch, rows have a button that opens the menu, and the model a long press. Hidden rows are grey with a crossed eye. While something is hidden, the notice with “Show all” stays. It applies to the 3D model, plans, cuts and edges.

**Projection:** a button of the bar changes the 3D view between perspective and orthographic from the same place. Its icon and tooltip say what it changes to. It is not shown in plans, which are always orthographic.

**Standard views:** a menu of the bar, only in 3D: isometric, top, front, back and both sides. They turn the perspective off, because they are read as drawings; the projection button turns it on again. The front is the side where the courtyard opens. Their directions are in `src/engine/framing.ts`.

**Link:** “Copy link” in the top bar puts everything that is seen after the `#` of the address, so no server is needed. The panel, the grid and the measurements are not in it, and the language and theme stay those of whoever opens it. The view is saved for the part that the panel leaves free, so it also fits a screen of another shape. If the models have changed since, the view opens without the element and without what was hidden.

The camera frames the building in the space the panel and the bar leave free.

## Elevation and shape

Floating surfaces use `popover`, lighter than the canvas in dark, with a 1px border, a medium shadow and 14px corners. Controls keep the shadcn radius.

## Icons

Phosphor, bold, 16px, or 20px in the rail. An icon without text always has a tooltip and an accessible name. The weight is set once in `App.tsx`. `components/icons/SectionIcon.tsx` is drawn on the same 256 grid because Phosphor has no section plane.

## Components

Components in `components/ui` are the shadcn originals. Adjust them where they are used, not there.

- **Property row:** name, value and a reserved place for the copy button. The button shows when the row is hovered or focused, and always on touch screens. It turns into a check for 1.5 seconds.
- **Tree row:** 28px, or 44px on touch. The selected element is solid teal.
- **Section label:** a number beside the arrow, on the side the arrow leaves free. The active section also has Flip and Delete.
- **Sections notice:** stays while there are sections, with the count, Hide or Show, and Delete.
- **Measurement:** 2px teal line and a teal label with its delete button.

## Do and don't

- Do leave the model as clear as possible; new information goes in the panel.
- Do check light and dark, and below 1024px.
- Do keep targets at 40px or more on touch screens.
- Don't use teal for decoration or for buttons.
- Don't show a control that does nothing.
