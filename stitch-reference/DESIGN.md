---
name: Clinical Emergency Command
colors:
  surface: '#f7f9fb'
  surface-dim: '#d8dadc'
  surface-bright: '#f7f9fb'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f2f4f6'
  surface-container: '#eceef0'
  surface-container-high: '#e6e8ea'
  surface-container-highest: '#e0e3e5'
  on-surface: '#191c1e'
  on-surface-variant: '#3d4947'
  inverse-surface: '#2d3133'
  inverse-on-surface: '#eff1f3'
  outline: '#6d7a77'
  outline-variant: '#bcc9c6'
  surface-tint: '#006a61'
  primary: '#00685f'
  on-primary: '#ffffff'
  primary-container: '#008378'
  on-primary-container: '#f4fffc'
  inverse-primary: '#6bd8cb'
  secondary: '#565e74'
  on-secondary: '#ffffff'
  secondary-container: '#dae2fd'
  on-secondary-container: '#5c647a'
  tertiary: '#006947'
  on-tertiary: '#ffffff'
  tertiary-container: '#00855b'
  on-tertiary-container: '#f5fff6'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#89f5e7'
  primary-fixed-dim: '#6bd8cb'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#005049'
  secondary-fixed: '#dae2fd'
  secondary-fixed-dim: '#bec6e0'
  on-secondary-fixed: '#131b2e'
  on-secondary-fixed-variant: '#3f465c'
  tertiary-fixed: '#6ffbbe'
  tertiary-fixed-dim: '#4edea3'
  on-tertiary-fixed: '#002113'
  on-tertiary-fixed-variant: '#005236'
  background: '#f7f9fb'
  on-background: '#191c1e'
  surface-variant: '#e0e3e5'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.025em
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  title-sm:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: -0.005em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.04em
  data-metric:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.03em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-tablet: 1.25rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-tablet: 1.5rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system delivers an ultra-minimal, high-precision clinical interface optimized for high-stress medical and facility emergency environments. The visual atmosphere communicates immediate clarity, stability, and surgical exactness, stripping away visual noise in favor of rapid legibility and instant decision-making.

### Design Movement & Aesthetic
The aesthetic adheres to **Clinical Modernism**:
- Restrained, purpose-driven surfaces devoid of decorative ornamentation or theatrical sci-fi motifs.
- Crisp structural divisions built with hairline dividers rather than heavy boundaries.
- High-trust utility that provides operators, clinical triage teams, and incident managers with authoritative status cues under extreme pressure.
- Deliberate visual balance: quiet neutral fields paired with unambiguous semantic signal states.

## Colors

The palette is engineered for clinical legibility, strict contrast hierarchy, and rapid emergency triage signaling.

### Core Roles
- **Primary (`#0D9488`)**: Medical Teal. Directs user focus to primary command actions, selected filter states, active navigation tabs, and system confirmations.
  - Hover state: `#0F766E` (Teal Deep).
- **Secondary / Content Ink (`#0F172A`)**: Deep Slate. High-contrast ground for titles, critical numerical readouts, and core operational data.
- **Tertiary / Status Safe (`#10B981`)**: Emerald Green. Dedicated to verified clear sectors, functioning evacuation paths, and stable triage status.
- **Neutral / Canvas Ground (`#F8FAFC`)**: Soft slate-white canvas providing an eye-resting baseline that reduces visual fatigue during sustained shifts.

### Supporting Text Tiers & Dividers
- **Secondary Text**: `#64748B` for secondary labels, metadata, and supporting telemetry.
- **Tertiary / Placeholder Text**: `#94A3B8` for input placeholders, disabled elements, and non-actionable timestamps.
- **Border / Hairline Tone**: `#E2E8F0` for structural separation across cards, panels, and table rows.
- **Card Surface**: `#FFFFFF` solid white to float critical containment zones above the `#F8FAFC` foundation.

### Semantic Triage Accents
- **Hazard / Critical (`#EF4444`)**: Immediate containment failure, active fire alarm, patient code state.
- **Warning / Advisory (`#F59E0B`)**: Smoke detection, perimeter advisory, pending dispatch.

## Typography

Typography relies entirely on **Inter** to ensure maximum optical clarity across displays, dense data grids, and ambient incident boards.

### Application Rules
- **Tabular Figures**: Enable font feature settings (`"tnum" 1`) for all telemetry tables, incident counts, floor occupancy numbers, and countdown timers to prevent jitter during live updates.
- **Metric Emphasis**: The `data-metric` style provides immediate situational awareness for vital signs, sector capacity, and active unit tallies.
- **Micro Labels (`label-sm`)**: Used for metadata badges, status tags, and sector abbreviations. Rendered in uppercase with slight tracking (`0.04em`) to maintain legibility at glance speed.
- **Hierarchical Discipline**: Reserve bold weights (`700`) strictly for top-tier metrics and alert states; standard operational details stay between regular (`400`) and medium (`500`) to preserve an uncrowded interface.

## Layout & Spacing

The layout operates on an uncompromising 8-point base grid (with a 4-point micro-scale for compact controls and alerts) to establish systematic order and predictability across complex monitoring consoles.

### Grid & Responsiveness
- **Desktop (1024px and above)**: 12-column grid. Outer canvas margin is `2rem`, and column gutters are `1.5rem`. Side-rail incident trackers and spatial evacuation schematics sit side by side without overlapping panels.
- **Tablet (768px – 1023px)**: 8-column layout. Margin shrinks to `1.5rem` with `1.25rem` gutters. Ancillary unit logs collapse into selectable secondary tabs or collapsible drawers.
- **Mobile (Below 768px)**: 4-column layout with a compact `1rem` outer margin and `1rem` gutters. Top incident alerts pin permanently beneath the navigation bar, stacking widgets vertically.

### Spatial Discipline
- Use `space-xs` (4px) and `space-sm` (8px) for tightly grouped telemetry pairs (e.g., vital sign icons next to real-time units).
- Use `space-md` (16px) for interior card padding in dense views and `space-lg` (24px) for executive overview cards.
- Major layout divisions and zone groupings maintain at least `space-xl` (32px) separation to avoid visual collision between unrelated emergency sectors.

## Elevation & Depth

Visual hierarchy is established primarily through **tonal layers and surgical hairline borders**, supplemented by soft, low-amplitude ambient diffusion. Heavy dropshadows and dark skeuomorphic gradients are strictly avoided to keep the interface clinical and distraction-free.

### Hierarchy Tiers
1. **Base Layer (Ground)**: Color `#F8FAFC`. Houses the structural canvas grid and global breadcrumbs.
2. **Elevated Panels (Level 1 - Cards & Tables)**: Solid `#FFFFFF` fill bounded by a crisp 1px border (`#E2E8F0`). Supported by an ambient micro-shadow: `0 1px 3px rgba(0, 0, 0, 0.05)`.
3. **Floating Overlays (Level 2 - Flyouts & Menus)**: Solid `#FFFFFF` surface accompanied by a 1px border (`#E2E8F0`) and a soft diffused shadow: `0 10px 15px -3px rgba(0, 0, 0, 0.04), 0 4px 6px -2px rgba(0, 0, 0, 0.02)`.
4. **Emergency Priority Modals (Level 3 - Critical Dispatch & Alarms)**: Solid `#FFFFFF` surface with an alert-tinted ambient border, paired with an emergency backdrop scrim (`rgba(15, 23, 42, 0.35)` with a subtle 2px backdrop blur).

### Focus and Active Depths
Interactive focus avoids dramatic volumetric shift; state changes rely on crisp 2px primary `#0D9488` focus rings with a 2px white offset, keeping elements anchored in their planar space.

## Shapes

The design system implements a controlled corner scale that softens data-dense monitors while maintaining geometric discipline.

### Geometry Specifications
- **Cards & Data Modules**: Base `rounded-lg` (16px / `1rem`) creates distinct visual containers that organize dense clinical telemetry.
- **Interactive Controls & Inputs**: Standardized at `rounded` (8px / `0.5rem`) for buttons, form text fields, and list item selection boundaries.
- **Pills & Status Indicators**: Full roundedness (`9999px` / `rounded-full`) for evacuation status badges, sensor state tags, and dispatch counters.
- **Divider Hairlines**: 1px solid vectors with square terminations, reinforcing structural stability.

## Components

### Buttons
- **Primary Action**: Background `#0D9488`, text `#FFFFFF`, font weight 600, border radius `8px`. Hover background `#0F766E`. Active state scales subtly down (`scale(0.98)`).
- **Secondary / Clinical Action**: Background `#FFFFFF`, border `1px solid #E2E8F0`, text `#0F172A`. Hover background `#F8FAFC` and border `#CBD5E1`.
- **Destructive / Emergency Action**: Background `#EF4444`, text `#FFFFFF`. Hover background `#DC2626`. Focus ring `#EF4444`.

### Chips & Status Pills
- **Safe / Operational Route**: Background `#ECFDF5`, text `#065F46`, border `1px solid #A7F3D0`. Uses a leading 6px solid `#10B981` circular status dot. Fully rounded (`rounded-full`).
- **Caution / Hazard Present**: Background `#FFFBEB`, text `#92400E`, border `1px solid #FDE68A`. Uses a leading 6px solid `#F59E0B` indicator.
- **Critical / Fire / Evacuate**: Background `#FEF2F2`, text `#991B1B`, border `1px solid #FECACA`. Uses a leading 6px solid `#EF4444` indicator with a subtle pulsing animation for active incidents.

### Cards & Modules
- Built on `#FFFFFF` with a uniform 1px `#E2E8F0` border and `16px` (`rounded-lg`) border radius.
- Padding inside regular cards is `24px`; dense sector widgets use `16px`.
- Card headers feature an explicit bottom border (`1px solid #F1F5F9`) separating the module title and telemetry tools from the core payload.

### Input Fields & Controls
- **Text Inputs**: Height 40px, background `#FFFFFF`, border `1px solid #E2E8F0`, radius `8px`, text `#0F172A`. Focused state: border `#0D9488` with a 2px `#0D9488` focus ring at 20% opacity.
- **Checkboxes & Radios**: Standard 16x16px frame with a 1px `#CBD5E1` border. Checked fill `#0D9488` with an interior white checkmark.

### Telemetry Lists & Data Rows
- Table rows and monitoring lists use alternating clean hover bands (`#F8FAFC`) with an explicit `1px solid #F1F5F9` bottom boundary.
- Selected incident items introduce an uninterrupted 3px left border in `#0D9488`, anchoring the user's operational context without shifting row dimensions.

### Specialized Incident Banner
- A top-anchored banner reserved for facility-wide emergency protocols. Features a left-bordered stripe (4px width) reflecting the active tier color (`#EF4444`, `#F59E0B`, or `#10B981`) on a crisp `#FFFFFF` surface with an elevated shadow tier.