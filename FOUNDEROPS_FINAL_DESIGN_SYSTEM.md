# FounderOps Final Design System (Phase 11)

## 1. Visual Philosophy & Surface Hierarchy
FounderOps adopts a **light-first, analytical, high-trust enterprise SaaS** visual grammar inspired by Linear's neutral structure, Datadog's crisp observability clarity, Dovetail's editorial evidence contrast, and Outset's calm respondent focus.

- **Canvas Background (`--color-background`)**: `#F8FAFC` (crisp slate-50 neutral backdrop)
- **Primary Surface (`--color-surface`)**: `#FFFFFF` (cards, inspector drawers, primary reading surfaces)
- **Secondary Surface (`--color-surface-secondary`)**: `#F1F5F9` (segmented tracks, subtle table headers, callout wells)
- **Primary Hairline Border (`--color-border`)**: `#E2E8F0` (`1px solid`, primary structural boundary—replaces heavy shadows)
- **Strong Border (`--color-border-strong`)**: `#CBD5E1` (interactive control borders, hover elevation)

### Strict Visual Discipline Rules
1. **No Decorative Glows or Dark Space Gimmicks**: Removed the pitch-black spinning 3D WebGL crystal core; replaced with a light-first data-driven **Portfolio Risk & Exposure Canvas** (`#FFFFFF` / `#F8FAFC`) synchronized with the triage panel.
2. **Zero-Pill Metadata**: Static metadata (dates, budgets, IDs, counts) renders as crisp inline typography joined with `·` separators rather than rounded pill capsules. Interactive segmented filters and true semantic statuses retain restrained `rounded-md` / `rounded-sm` badges paired with explicit icons/text.
3. **No Pulsing Dots (`animate-ping` / `animate-pulse`)**: All decorative blinking dots removed from headers, pipeline chips, and sync badges.
4. **No Thick Left Accent Stripes (`border-l-3` / `border-l-4`)**: Quoted customer evidence renders inside clean hairline surfaces with `<mark>` text spans for targeted criterion highlights.
5. **No Nested Card-Within-Card Boxes**: Use hairline dividers (`divide-y divide-border`) and clean padding tiers instead of stacked bordered boxes.

---

## 2. Color Tokens & Accessible Contrast (WCAG 2.2 AA)
| Token Role | Hex | Usage | Contrast Pairing |
| :--- | :--- | :--- | :--- |
| Primary Action | `#4F46E5` (`--color-primary-interaction`) | Primary CTAs, focus rings, active tab underlines | `#FFFFFF` text (>= 5.7:1) |
| Primary Deep | `#3730A3` (`--color-primary`) | Primary hover, active sidebar text | `#EEF2FF` container (>= 8.5:1) |
| Ink Primary | `#0F172A` (`--color-text-primary`) | Headlines, table titles, primary body | `#FFFFFF` / `#F8FAFC` (>= 16:1) |
| Ink Secondary | `#475569` (`--color-text-secondary`) | Supporting prose, axis labels, helper text | `#FFFFFF` (>= 7.5:1) |
| Ink Muted | `#64748B` (`--color-text-muted`) | Metadata delimiters, timestamps (`>=11px`) | `#FFFFFF` (>= 4.7:1) |
| Critical / Regressed | `#DC2626` / `#B91C1C` on `#FEF2F2` | Withdrawn evidence, `FAIL` gates, `REVALIDATION` cascades | Paired with `XCircle` icon + text |
| Warning / Review | `#D97706` / `#B45309` on `#FFFBEB` | `PAUSED`, `NEEDS REVIEW`, `AWAITING APPROVAL`, `DISPUTED` | Paired with `AlertTriangle` / `PauseCircle` icon + text |
| Success / Verified | `#059669` / `#047857` on `#ECFDF5` | `VERIFIED` quotes, `PASS` rules, `APPROVED` gates, unaffected branches | Paired with `CheckCircle2` icon + text |

> **Color-Independence Guarantee**: Every semantic state combines hue with an explicit `lucide-react` icon and unambiguous uppercase/title text label (`FAIL`, `PASS`, `WITHDRAWN`, `PAUSED`, `REVALIDATION`).

---

## 3. Typography & Numeric Precision
- **UI & Display Sans**: `Plus Jakarta Sans` (`-0.02em` tight tracking on headings, `text-balance` on headlines)
- **Monospace Telemetry & IDs**: `JetBrains Mono` (`DEC-01`, `EV-07`, `AC-04`, SHA-256 hashes, versions `v1.2`/`v1.3`)
- **Tabular Figures**: `tabular-nums` applied to all budgets (`₹2,00,000`), criterion counts (`2/3`), progress percentages, and timestamps so values never jitter on state updates.

| Scale Role | Size / Line Height | Weight | Usage |
| :--- | :--- | :--- | :--- |
| Display / Hero Headline | `22px–24px` / `1.2` | `700` | Overview triage header, Decision Workspace title |
| Section Headline | `15px–16px` / `1.3` | `600` | Top bar title, module card headings |
| Card / Row Title | `13px–14px` / `1.4` | `600` | Decision names, experiment titles, queue rows |
| Body Copy | `13px–14px` / `1.55` | `400` | Commitment summaries, customer quotes, rationales |
| Telemetry / Micro Label | `11px–12px` / `1.35` | `500–600` | Node IDs, acceptance ratio counts, audit stamps |

---

## 4. Layout Grid, Spacing & Responsive Rules
- **Desktop Sidebar (`>= 1024px`)**: Fixed `224px` (`w-56`) crisp white sidebar with workspace header, 4 primary views (`Overview`, `Decisions`, `Experiments`, `Monitor`), keyboard shortcut hint (`⌘K`), and bottom founder profile popover.
- **Top Bar (`h-14` / `56px`)**: Single sticky row exposing Page Title, Workspace context label (`Illustrative scenario` or live tenant workspace name), **`Search ⌘K` command button**, **`+ New decision` CTA**, Alerts popover, and Help modal. Zero spurious toggles (`Remix`, `Device` removed from main header; reset remains inside Profile Menu & Command Palette).
- **Breakpoints Verified**:
  - `1920×1080` & `1440×900`: Full split-pane Decision Workspace (7/5 cols), 3-column Datadog Decision Monitor (left facets + ReactFlow canvas + right node inspector).
  - `1280×720`: Compact 224px sidebar + clean non-wrapping header + zero clipped cards.
  - `768×1024` (Tablet) & `390×844` (Mobile): Collapsible off-canvas navigation drawer, compact top header (`<= 56px`, `< 7%` viewport height), stacked split-pane views with zero horizontal page overflow.

---

## 5. Motion & Reduced-Motion Policy
- **Functional Motion Only**: Smooth height/opacity transitions (`180–240ms`, `cubic-bezier(0.22, 1, 0.36, 1)`) for drawer opens, tab underlines (`layoutId`), and criterion progress fills.
- **Flagship Cascade Animation (`900–1500ms`)**: Sequential node-to-edge highlighting in `DecisionMonitorView.tsx` traces broken causality across affected nodes while dimming/preserving unaffected branches.
- **`prefers-reduced-motion`**: Enforced globally via `<MotionConfig reducedMotion="user">` in `App.tsx`, CSS `@media (prefers-reduced-motion: reduce)` in `src/index.css`, and explicit `window.matchMedia('(prefers-reduced-motion: reduce)')` guards in `DecisionExposureCanvas.tsx`, `DecisionMonitorView.tsx`, and `PublicCustomerInterviewView.tsx`.
