# Capsicum Academy interface standard

Design reference: https://github.com/dickwu/apple-design-skill (SKILL.md and references/hig-lookup.md). Reviewed accessibility, color, layout, typography, dark mode and entering-data references. This is a locally implemented design system, not an installation of the third-party skill or copied Apple assets.

## Priorities
- Critical: navigable, labelled controls, keyboard focus, touch targets, scalable text, preserved data and safe restore.
- High: coherent mobile tab bar and desktop sidebar, compact header, all destinations reachable via page picker, consistent spacing and typography, semantic color tokens, clear task hierarchy.
- Medium: progressive disclosure for search, preferences and page index; dashboard leads with stage and next action; secondary actions grouped. Keep legacy scientific diagrams and established technical palettes readable rather than invert them indiscriminately.

## Implementation & review
System fonts, existing SVG icons, HTML controls, CSS tokens, no remote fonts or added dependencies. All existing routes and data/finance/cloud routines retained. Browser regression across mobile and desktop, 320px reflow, dark home and university, keyboard/accessibility and offline cache tests. Verify on a physical phone/tablet, audit each complex legacy module's dark appearance and input flows before claiming complete Apple HIG alignment. No production promotion until existing cloud release gates pass.
