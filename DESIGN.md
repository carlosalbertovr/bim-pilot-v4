---
name: BIM Pilot
description: An IFC building viewer that reads like a set of architect's drawings.
colors:
  primary: "#046666"
  primary-foreground: "#ffffff"
  primary-dark: "#3fb3b0"
  primary-foreground-dark: "#14181a"
  background: "#ffffff"
  background-dark: "#14181a"
  foreground: "#14181a"
  foreground-dark: "#f1f4f3"
  muted: "#eef3f2"
  muted-dark: "#1f2628"
  accent-dark: "#2a3335"
  muted-foreground: "#5c6664"
  muted-foreground-dark: "#a3aeab"
  border: "#d6dad9"
  border-dark: "#343b3d"
  input: "#7d8583"
  input-dark: "#8a9492"
  destructive: "#b3261e"
  destructive-dark: "#f2867e"
  plan-wood: "#b4bcba"
  plan-wood-dark: "#4d5658"
  model-surface: "#f4f3ef"
  model-slab: "#dcdad3"
  model-line: "#5b6462"
typography:
  headline:
    fontFamily: "'Archivo Variable', sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "'Archivo Variable', sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "'Archivo Variable', sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.5
    fontFeature: "tabular-nums"
  label:
    fontFamily: "'Archivo Variable', sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.43
rounded:
  none: "0px"
  full: "9999px"
spacing:
  row: "10px"
  toolbar-gap: "12px"
  edge: "16px"
  edge-lg: "24px"
  section: "28px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "44px"
  button-toolbar:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "46px"
  button-toolbar-hover:
    backgroundColor: "{colors.muted}"
  button-ghost:
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    size: "36px"
  button-ghost-hover:
    backgroundColor: "{colors.muted}"
  storey-tab:
    textColor: "{colors.foreground}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "64px"
  storey-tab-hover:
    textColor: "{colors.primary}"
  storey-tab-current:
    textColor: "{colors.primary}"
    typography: "{typography.title}"
  view-toggle:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 14px"
    height: "44px"
  view-toggle-on:
    backgroundColor: "{colors.foreground}"
    textColor: "{colors.background}"
  switch-off:
    backgroundColor: "{colors.input}"
    rounded: "{rounded.full}"
    width: "32px"
    height: "18.4px"
  switch-on:
    backgroundColor: "{colors.primary}"
  panel:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    padding: "28px 24px"
    width: "320px"
---

# Design System: BIM Pilot

## Overview

**Creative North Star: "The Architect's Drawing"**

The interface is a drawing sheet: white paper, black ink and one teal. The building takes most of the screen. The interface sits at its edges, held by thin ink lines.

The same ink draws the interface and the floor plan. Cut walls are solid ink, lighter parts are grey, and the selected part is teal. Dark theme swaps paper and ink.

Text is plain and compact, in one typeface. Nothing decorates. Motion is short, and it confirms a change.

**Key Characteristics:**
- White paper, near-black ink, one teal.
- One typeface: Archivo.
- Square corners and 1px lines.
- Flat surfaces; menus are the only layer that floats.
- The plan and the interface share the same colours.

## Colors

Ink and paper with a slight green tint in the greys, and one teal. Tokens ending in `-dark` are the dark theme values of the same role.

### Primary
- **Drawing Teal** (`primary`, `primary-dark`): the current storey, the selected part, switches that are on, loading progress, keyboard focus, text selection, link and tab hover, and the main action. The dark theme uses a lighter teal so it reads on ink.

### Neutral
- **Paper** (`background`): the page, panel and toolbar. In a plan, walls seen from above, slabs, stairs and glass also take this colour, so only the lines remain.
- **Ink** (`foreground`): text, the lines between main areas, toolbar borders, the active view mode, and cut walls, columns, beams and slabs.
- **Wash** (`muted`): hover fill for buttons, and the focused menu item in light. In dark it is also the menu surface; the focused item there uses `accent-dark`.
- **Graphite** (`muted-foreground`): secondary text and row labels.
- **Hairline** (`border`): lines between rows and the empty part of the progress bar.
- **Pencil Grey** (`input`): switches that are off, scrollbars, and thin lines in the plan.
- **Correction Red** (`destructive`): error text when a model fails to load.

### Model
- **Plaster, Concrete and Steel** (`model-surface`, `model-slab`, `model-line`): walls and roofs, slabs, then stairs and railings in 3D. They are the same in both themes. Doors, furniture and glass keep their IFC colour in 3D.
- **Joinery Grey** (`plan-wood`): doors, furniture and fixtures in the plan.

### Named Rules
**The One Teal Rule.** Teal is the only accent. It marks the current storey, the selected part, focus, progress or the main action.

**The Same Ink Rule.** The plan uses the interface's own paper, ink, grey and teal. When one of these tokens changes, `src/engine/appearance.ts` changes with it.

**The Open Cut Rule.** In the open 3D view the cut is always dark ink with the light-theme teal, in both themes, because the 3D model stays light.

## Typography

**Display Font:** Archivo Variable (with sans-serif)
**Body Font:** Archivo Variable (with sans-serif)

**Character:** One sturdy sans for everything. Weight and size make the hierarchy: medium for reading, bold for names and counts.

### Hierarchy
- **Headline** (700, 24px, 1.25): the panel title: building, storey or part. Lines are balanced.
- **Title** (700, 15px, 1.5): section headings in the panel, the current storey tab and counts.
- **Body** (500, 15px, 1.5): text, rows and storey tabs.
- **Label** (500, 14px, 1.43): buttons, menus, the source credit and status messages.

The product name in the header is bold at 18px. The load error heading is bold at 20px.

### Named Rules
**The Tabular Rule.** All figures use equal-width digits, so counts line up in columns.

**The Steady Tab Rule.** Each storey tab reserves the width of its bold text, so tabs do not move when one is selected.

## Layout

The app fills the screen height and the page does not scroll. On desktop a 64px header holds the logo, the storey tabs, language and theme. The viewer takes the space below, with a 320px panel on the right that scrolls by itself.

There is one breakpoint, at 1024px (64rem). Below it, the storey tabs move to their own 48px row and scroll sideways. The panel moves under the viewer at 42% of the screen height. Toolbar labels shorten or leave only the icon.

Side padding is 16px on small screens and 24px on desktop. Panel sections start 28px below the previous one, and rows have 10px above and below. The toolbar sits bottom-left, 16px from the edges, or 24px on desktop.

Main controls are at least 44px high on small screens. On desktop, header buttons are 36px and the back button is 32px.

### Named Rules
**The Building First Rule.** Only the toolbar and the engine credit sit over the drawing. Everything else goes in the header or the panel.

## Elevation & Depth

The system is flat. Areas share one background and are separated by lines. In dark, menus use a slightly lighter surface.

### Shadow Vocabulary
None. Menus are outlined with a 1px ink line, like the toolbar.

### Named Rules
**The Two Lines Rule.** Ink lines separate the main areas. Hairlines separate rows inside an area.

## Shapes

Corners are square: the base radius is 0. Two shapes are round: the switch, whose pill shape makes it recognisable, and the logo tile, which is a brand asset.

Borders are 1px. The current storey has a 4px teal bar along the bottom of its tab. Icons are Lucide line icons at 16px.

In 3D, the selected part is filled in teal and framed by a teal box with 2.5px lines. Parts as large as a whole floor or roof have no box.

## Components

Colour and shadow changes take 150ms. The viewer fades in over 300ms, accordions open in 200ms and menus in 100ms. With reduced motion, these are almost instant and the camera jumps to its new view.

### Buttons
- **Shape:** square corners (0px), 14px medium text, 16px icon.
- **Primary:** teal with white text, 44px high. Used for "Retry" when loading fails.
- **Toolbar:** paper with a 1px ink border, 46px high to match the view toggle beside it.
- **Ghost:** no border or fill; used in the header and for the back button.
- **Hover / Focus:** toolbar and ghost buttons take the wash fill. Focus adds a teal border and a 3px solid teal ring. A pressed button moves down 1px, unless it opens a menu.

### Cards / Containers
- **Panel:** paper with one ink line on the side that meets the viewer. There are no cards.
- **Rows:** label on the left in graphite, value on the right in ink, with a hairline below. In a storey's list the names are in ink and the counts are bold.
- **Accordion:** IFC property sets open one by one or together. The first starts open. The rows inside are indented 16px.

### Inputs / Fields
- **Switch:** 32px by 18.4px; teal when on, pencil grey when off. The whole 44px row is clickable. While a model loads, the switch is disabled and the row shows a status text.
- **Search:** 44px high, 1px ink border, a magnifier on the left and a clear button on the right when there is text.

### Element Tree
- **Rows:** a chevron, the name, and the count in bold on the right. First-level rows are 44px high with a hairline at the end of each section. Inner rows are 36px on desktop and 44px on small screens, indented 14px per level.
- **States:** the name turns teal on hover. Focus is a 2px solid teal ring inside the row.
- **Long groups:** they show 100 elements at a time, with an underlined row to show more.

### Navigation
- **Storey tabs:** the main navigation. Text is ink at rest and teal on hover. The current tab is bold teal with a 4px bar at the bottom.
- **Focus:** a 2px solid teal ring inside the tab.
- **Menus:** language and theme open small menus aligned to the right, with a check on the current choice.

### View Toggle
Switches a storey between its plan and the open 3D cut. The two options share one ink border, and the active one is solid ink with paper text. Teal shows where you are; ink shows how you are looking at it.

### Tools
Measure, Cut and Fit share one ink border at the bottom left, next to the view toggle, with hairlines between them. An open tool is solid ink and takes over the panel. On small screens only the icons remain, each with its name for screen readers.
- **Choices in the panel:** the same ink frame, full width, 44px high.
- **Measurements:** 2px teal lines over the canvas, dashed while unfinished, with short ticks at both ends of a length. The value sits in a teal box. The panel repeats every value as a row with its delete button.
- **Cursor while measuring:** a square on a corner, a circle on an edge and a dot on a surface.
- **Slider:** a 4px track with a 20px round handle and a 44px touch area. The value is always written above it.

### Loading and Error
Loading shows the building's name, a percentage and a 4px teal bar, 240px wide, in the centre of the viewer. An error shows a heading, one line of help and the primary button in the same place.

## Do's and Don'ts

### Do:
- **Do** use teal for the current storey, the selected part, focus, progress and the main action.
- **Do** separate main areas with a 1px ink line and rows with a hairline.
- **Do** keep corners square. The switch and the logo tile are the exceptions.
- **Do** keep the colours in `src/engine/appearance.ts` equal to the interface tokens.
- **Do** put new information in the panel.
- **Do** check new screens in light and dark, and below 1024px.

### Don't:
- **Don't** add a second accent colour. The colours in the 3D model belong to the building.
- **Don't** add shadows, menus included.
- **Don't** put panels or labels over the drawing. The toolbar and the engine credit are enough.
- **Don't** add a second typeface.
- **Don't** use the hairline as the only border of a control; it is too faint on paper.
