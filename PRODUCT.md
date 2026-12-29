# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: people evaluating Carlos Velázquez's work, such as recruiters, technical leads and potential clients. They arrive from his portfolio, have little time, and may not know IFC or BIM. The value has to be visible at once.

Secondary: BIM professionals, who must find correct IFC terms and data when they look closer.

## Product Purpose

BIM Pilot lets anyone explore an IFC building model in the browser, with no desktop software. Version 4 rebuilds the v2 pilot in better condition. It succeeds when a visitor moves from the 3D building to a storey's floor plan, and to an element's data, without instructions.

## Positioning

The building's own storeys are the navigation: the plans, tree and data all come from the IFC, not from content prepared by hand.

## Operating Context

- Opened from a portfolio link, usually on a desktop and sometimes on a phone.
- The building loads as soon as the app opens. The catalogue is a selector inside the viewer.
- It should read as a 3D viewer a BIM professional would use every day, and still be easy for anyone. Storeys and their 2D plans are the first view of the panel.

## Capabilities and Constraints

- Static site: no server, accounts or IFC upload. Models ship with the app, already converted to Fragments.
- Planned viewer: selection, spatial tree with search, properties (attributes, property sets, quantities, materials), floor plans per storey, elevations, sections, hide, isolate, X-ray, perspective and orthographic cameras, and length, area and angle measurement.
- Storeys, names and values come from the IFC and are shown as authored; they are not translated.
- Desktop first. On a phone: navigate, change storey, select and read properties.
- Interface in Spanish and English; light, dark and system themes.
- Stack: React, Vite, Tailwind, shadcn/ui and That Open Engine.

## Brand Commitments

- Name: BIM Pilot. Keep the existing logo and its teal (#046666, and #1E9090 on dark).
- Everything else in the v2 look is open to redesign.

## Evidence on Hand

- One project, a three-storey school: architecture (5,466 elements) and structure, five storey entries each. See `models/catalog.ts` and `src/generated/models.json`.
- Open: the original terms of the school models should be confirmed before publishing.
- There are no testimonials, customers, usage figures or benchmarks. Do not invent any.

## Product Principles

1. The building comes first; the interface makes room for it.
2. A storey is a place you go to, not a filter you configure.
3. Plain words first, IFC detail one step away.
4. Never show a control that does nothing.
