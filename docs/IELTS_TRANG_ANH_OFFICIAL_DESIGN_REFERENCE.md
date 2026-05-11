# IELTS TRANG ANH official design reference

Status: active official UI direction  
Reference image: `public/design-reference/ielts-trang-anh-ocean-dashboard-reference.png`

## Visual principles

- Ocean blue is the primary identity color for headers, navigation, CTAs, and trust surfaces.
- Soft yellow is the accent for audit notices, positive momentum, import warnings, and highlighted actions.
- Cards should be white or cream, rounded generously, and elevated with soft shadows.
- Layout should feel premium SaaS, academic, evidence-first, and easy to understand.
- The sidebar must clearly separate Student, Teacher, and Admin areas.
- Every page should inherit the IELTS TRANG ANH shell and global design system, not plain HTML/default browser styling.
- Use subtle 3D-style educational motifs through gradients, glass panels, illustrated cards, shields, charts, books, waves, and audit objects.

## Implementation anchors

- Global shell: `src/components/AppShell.tsx`
- Global design system: `src/app/globals.css`
- PWA manifest: `public/manifest.webmanifest`
- App icon: `public/icon.svg`
- Public reference image: `public/design-reference/ielts-trang-anh-ocean-dashboard-reference.png`
- Docs reference image: `docs/design-reference/ielts-trang-anh-ocean-dashboard-reference.png`

## Design tokens

- Primary ocean: `#0750ad`, `#063477`, `#05245a`
- Ocean highlight: `#27a7f5`, `#8bdcff`, `#e7f7ff`
- Yellow accent: `#ffc847`, `#ffe59a`, `#fff6d9`
- Card paper: `#ffffff`, `#fffaf0`
- Ink: `#082451`

## Product rule

When adding or changing pages, start from the existing global classes such as `page-header`, `hero-card`, `card`, `metric-card`, `panel`, `badge`, `button`, `table-wrap`, `grid-2`, `grid-3`, and `grid-4`. If a page needs a new pattern, it should still use the same ocean-blue, soft-yellow, rounded glass-card language.

