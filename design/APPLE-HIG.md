# Capsicum Academy interface standard

Design reference: https://github.com/dickwu/apple-design-skill (SKILL.md and references/hig-lookup.md). Reviewed accessibility, color, layout, typography, dark mode and entering-data references. This is a locally implemented design system, not an installation of the third-party skill or copied Apple assets.

## Priorities
- Critical: navigable, labelled controls, keyboard focus, touch targets, scalable text, preserved data and safe restore.
- High: coherent mobile tab bar and desktop sidebar, compact header, all destinations reachable via page picker, consistent spacing and typography, semantic color tokens, clear task hierarchy.
- Medium: progressive disclosure for search, preferences and page index; dashboard leads with stage and next action; secondary actions grouped. Keep legacy scientific diagrams and established technical palettes readable rather than invert them indiscriminately.

## Implementation & review
System fonts, existing SVG icons, HTML controls, CSS tokens, no remote fonts or added dependencies. All existing routes and data/finance/cloud routines retained. Browser regression across mobile and desktop, 320px reflow, dark home and university, keyboard/accessibility and offline cache tests. Verify on a physical phone/tablet, audit each complex legacy module's dark appearance and input flows before claiming complete Apple HIG alignment. No production promotion until existing cloud release gates pass.

## R2–R9 task-focused redesign (9 December 2026)
Source review: SKILL.md, topic lookup, accessibility, color, layout, typography, entering-data and dark-mode references. Onboarding reference file could not be fetched in this session; optional onboarding follows the skill's general layout and interaction principles. Design priorities: task navigation before decoration; no automatic hiding of active form fields; accessible headings and explicit download/restore consent. R2 Farm: links to inspections, payroll/stock, harvest and ledger. R3 Learning: chapter, exam, glossary, textbooks and reading spacing. R4 Mission: stage-oriented task links. R5 Clinic: symptom and evidence routes. R6 Calculators: lab and finance links, form spacing. R7 Business: module and nested panel navigation. R8 Cloud: explicit device/cloud copies and optional conflict report; no automatic download on inspection; onboarding on Home. R9 Existing 26-route mobile/desktop regression plus route-specific entry checks and selector-level accessibility diagnostics. Scientific diagrams and unconverted legacy screens retain their light surfaces under dark shell to avoid unsafe contrast regressions; dark mode coverage is incomplete. No underlying calculations, RLS, database schema or farm storage keys changed. Pending: visual inspection of all route screenshots, physical devices, cloud recovery/sync and exact CI completion.

## R10 visual QA gate
R2–R9 workflow 48212438128 rendered 26 routes on phone/desktop and initial 412px axe scans reported no violations, but stopped on a duplicate university revision queue label. R10 distinguishes shortcut labels, opens a disclosure target before focus, and scopes regression selectors to the real summaries. The independent visual QA job records every primary route at 320/768/1536 CSS pixels in light/dark themes, saves viewport PNGs plus JSON diagnostics, checks document overflow, navigation hit sizes, route content, theme and serious/critical axe findings. No external media, actual credentials, or real farm data are used. Existing functional/offline regressions remain mandatory; screenshots are not visual approval until inspected by a human. 3-day artifact retention to conserve free storage. No production promotion until cloud and release gates pass.

## R11 evidence-driven polish (9 December 2026)
R10 artifact 16241092867: 156 actual Chromium viewport screenshots, 156 diagnostic records; reviewed six contact sheets across all routes, sizes and themes. R10 core and functional/offline browser suite passed; 154/156 visual cases passed. Two desktop timetable cases (light and dark) failed WCAG target-size: 22 lesson links each, measured examples 16px tall. R11 expands lesson link hit areas to at least 44 CSS px and adds explicit checks at each viewport, retaining axe checks. Screenshot review also found cramped mobile headers, a low first-content position, one-column shortcut stacks at 320px, and inconsistent light task cards in dark mode. R11 compacts chrome, permits two-column shortcuts with wrapping, applies semantic dark task surfaces and a native dark timetable. Original timetable content, navigation, print behavior, farm storage, cloud schema and authorization unchanged. Legacy scientific/financial surfaces intentionally remain light until individual dark-mode validation. New 156-case R11 matrix and physical/cloud gates must pass; screenshots cover first viewports, not every scrolled state. No production release until verified.

## R12 final-certification candidate
R11 artifact 16241303978 contained 156 PNG captures and report.json; contact-sheet review of phone and desktop dark states confirmed the light wrapper around dark cards. R11 153/156 visual cases passed; all timetable target-size checks passed, three dark timetable cases failed contrast for #view > .muted (1.57:1). Root CSS specificity was the cause. R12 removes the legacy light wrapper for all primary routes, applies native dark tokens and explicit common card, form, text, warning, table and button colors; diagrams and photos retain original colors. R12 checks computed workspace color-scheme, preserves axe/44px targets and existing functional regression, and adds isolated cloud UI browser integration. This is a candidate, not visual certification until the new matrix and actual screenshots are reviewed. Native dark styling is implemented across roots but nested states may still need correction. Production release requires live recovery/device and security gates in addition to CI.

## R13 — targeted release candidate
Workflow #156 (R12): core passed, functional browser stopped at dark home contrast; independent matrix 144/156. Artifact 16241943280 contains 156 screenshots and report. Reviewed actual phone and desktop dark contact sheets, plus exact selector diagnostics. All 12 failed cases are four dark routes at three widths: home secondary card captions on mint, learn legacy white units and textbook headers/rows, atlas caption on original illustration canvas, library legacy white cards and subject row labels. R13 uses scoped surface/text pairs, preserves scientific artwork and existing records, and retains the full 156-case gate. Added independently executed cloud browser step so another failure cannot hide its result. Session expiry/near-expiry rejection regression added. R13 verification required before any production promotion.

## R13 navigation and Settings refinement
R13 workflow 157 reached 156/156 visual cases, with functional/offline regression passing. Reviewed the real 26-route mobile and desktop screenshot contact sheets: shared controls repeated on every page, duplicate breadcrumb and title, and excessive above-fold scaffolding. Replaced the global search and display disclosure cards with icon actions, a grouped directory and a dedicated Settings route. Six bottom destinations remain stable; subroutes and all 27 destinations are reachable from the directory. Workspace shortcuts now use a compact disclosure rather than a tall redundant header card. Home promotes the recommended action above optional onboarding. Settings stores the existing device-local theme and reading settings, links to existing farm/data tools, and provides device/privacy details without introducing fake settings. No farm data, record schema, production branch, or RLS changes. Cloud fixture returns to Cloud after adding a local record; actual integration remains gated. Added settings, icon target, offline preference, grouped directory and full 27-route × 3 widths × 2 themes (162 screenshot) coverage. Review new artifacts before certifying; no production promotion.

## #158 screenshot review and navigation follow-up
All 162 route captures reviewed in six contact sheets, 27 routes each. Report: 162/162 passed; core and offline functional browser suite passed. Cloud mocked two-browser check failed after first revision, while waiting for the second browser inspect control. Added a signed-in-state assertion and safe diagnostics; no confirmed cloud fix until CI passes. First-viewport scope; 12 additional dialog captures and axe scans now included.

| Route | Individual observation and action |
|---|---|
| home | Main action visible; retain hierarchy |
| learn | Bright legacy entry cards; dark surfaces |
| plan | Readable timetable; retain |
| playbook | Narrow four-column tablet cards; two columns where grid applies |
| subsidy | Duplicate shortcut/index; consolidate |
| hybrid | Purposeful purple hero; retain |
| globalgrow | Readable country comparison; retain |
| rotation | Prominent safety notice; retain |
| videos | Narrow tablet cards; two columns |
| atlas | Clinic actions obscure diagnosis; collapse related tools |
| library | Bright legacy cards; adapt |
| tools | Bright studio card; adapt |
| journal | Bright structured-records card; adapt |
| launch | Readiness status and checks visible; retain |
| calendar | Bright weather card; adapt |
| mastery | Intentional color-coded levels; retain |
| photos | Repeated clinic tools and bright reference card; collapse/adapt |
| pesticides | Duplicate navigation; consolidate, preserve safety |
| dpr | Repeated index and shortcuts; consolidate |
| equipment | Repeated navigation; consolidate |
| market | Repeated navigation; consolidate, retain cautions |
| training | Narrow tablet providers; two columns where grid applies |
| cloud | Local/backup distinction clear; preserve guarded restore |
| production50 | Mission hero visible; retain |
| farm5 | Repeated navigation; consolidate |
| education5 | Repeated navigation before reading; consolidate |
| settings | Readable fields; improve field widths and row targets |

No scientific data, formulas, storage or authorization changes. Preview only.

## Workflow #159 certification review
Artifact 16247096244: 168 actual PNGs (162 primary-route captures, 6 search-dialog captures) and report.json. All 162 primary route checks passed; 12 dialog cases failed: populated search input consumed Escape, then the still-open dialog blocked the menu button and six menu PNGs were never produced. Reviewed the six contact sheets of actual captures. Dark entry-card surfaces, clinic disclosure, compact shortcuts, tablet cards and Settings layout are substantially more consistent; preserve those passing surfaces. Search results need readable line spacing and a persistent close target. Fix: explicit Escape/cancel handling, focus restoration, and test cleanup between dialogs so one failure cannot hide another capture. Added populated-search keyboard regression and independent dialog screenshots with axe and focus verification. Cloud defect: badge acquired data-connected, shadowing the panel's identical selector on subsequent paints. Use separate data-session-active badge attribute and test one connected-panel target, visible inspect control, hidden sign-in fields, navigation and logout. No scientific content, farm storage, RLS or database changes. Full exact-commit CI and real hosted/physical-device gates remain mandatory.
