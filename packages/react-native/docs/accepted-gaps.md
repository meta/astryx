# Accepted gaps: drawn components and their OS counterparts

<!-- Generated from accepted-gaps.json by scripts/check-accepted-gaps.mjs (--write). Edit the JSON, then re-render. -->

Accepted gaps between the components this library draws itself and the operating-system control that plays the same role (UIKit or SwiftUI on iOS, Material 3 on Android). One entry per drawn component and platform. `gaps` lists what the drawn surface does differently from the OS control and is accepted as it stands; `costPerOsRelease` says what must be re-checked when that OS ships a major (`none`: nothing; `visual`: the look against the new control; `behavioural`: motion, gestures, haptics and accessibility against the new control; `api`: the OS gained or changed an API that could close the gap or move the control into the native path). `reviewedAt` is the OS version a reviewed entry was last read against (compared by major: 26.2 and 26.3 are one major); `scripts/check-accepted-gaps.mjs` fails a reviewed entry whose major is older than `osMajors`, a component that no longer exists, a drawn component with a known counterpart and no row, and a stale accepted-gaps.md, and reports the `unreviewed` backlog (`gaps: []`, nothing documented yet). `withoutCounterpart` records, per platform, the components the derivation flags whose role has no OS control, with the reason.

## Summary

- OS majors the ledger is read against: iOS 26.2, Android 16.
- 109 entries over 67 components: 77 reviewed, 32 unreviewed (nothing documented yet; the backlog).
- 43 component-platform pairs have no OS counterpart (reasons below).
- At the next iOS major re-check: 1 none, 23 visual, 19 behavioural, 10 api.
- At the next Android major re-check: 2 none, 53 visual, 1 behavioural, 0 api.

## Drawn modes

- `default`: the drawn surface is what the component shows unless an app or theme opts into the native control.
- `fallback`: the drawn surface shows only where the native path cannot (no platform host, a theme or props the OS control cannot show, an explicit drawn presentation).
- `always`: there is no native path; the component is always drawn.

## Derivation

The components that must have a row are derived from the library, not from this ledger: every name the presentation seam lists (`NATIVE_CONTROL_NAMES` in `src/platform/presentation/controls.ts`), plus every component spec (a `<Name>.contract.ts` under `src/<Folder>/`, or a folder's `<Folder>.tsx`) whose header (the leading doc comment of its main file and platform views, its additions header, a README in its folder) names an OS control from the check's vocabulary. A derived component needs a row for each platform: an entry, or a reason without a counterpart; a part of a folder may be covered by its owner's rows. Entries beyond the derivation are kept and marked "ledger".

| Component                             | Derived from                                                              | iOS row          | Android row      |
| ------------------------------------- | ------------------------------------------------------------------------- | ---------------- | ---------------- |
| ActionSheet                           | spec: Material 3, UIAlertController, action sheet                         | entry            | entry            |
| AlertDialog                           | spec: Alert.alert, UIAlertController, action sheet                        | entry            | entry            |
| AppHeader                             | spec: Material 3, UINavigationBar, top app bar                            | entry            | entry            |
| Badge                                 | ledger                                                                    | no counterpart   | no counterpart   |
| BarButton                             | ledger                                                                    | entry            | entry            |
| BarButtonGroup                        | ledger                                                                    | entry            | no counterpart   |
| BarTitleCapsule                       | spec: Material 3, UINavigationBar, top app bar                            | entry            | entry            |
| BottomAccessory                       | spec: Material 3, UITabAccessory, UITabBarController                      | entry            | no counterpart   |
| BottomSheet                           | spec: UISheetPresentationController                                       | entry            | entry            |
| Button                                | seam; spec: Material 3, UIButton                                          | entry            | entry            |
| ButtonGroup                           | spec: UISegmentedControl                                                  | no counterpart   | entry            |
| Calendar                              | spec: DatePickerAndroid, DatePickerIOS, date picker                       | entry            | entry            |
| Card                                  | spec: Compose `Card`                                                      | no counterpart   | entry            |
| Carousel                              | ledger                                                                    | no counterpart   | entry            |
| ChatLayout (in Chat)                  | ledger                                                                    | entry            | no counterpart   |
| CheckboxIndicator (in Indicator)      | spec: CheckBox                                                            | no counterpart   | no counterpart   |
| CheckboxInput                         | spec: CheckBox                                                            | no counterpart   | entry            |
| Chip                                  | ledger                                                                    | no counterpart   | entry            |
| ClickableCard                         | spec: card control                                                        | no counterpart   | entry            |
| Collapsible                           | spec: DisclosureGroup                                                     | entry            | no counterpart   |
| ContextMenu                           | spec: UIContextMenuInteraction                                            | entry            | entry            |
| DateInput                             | seam; spec: DatePickerAndroid, DatePickerIOS, UIDatePicker, date picker   | entry            | entry            |
| DateRangeInput                        | seam                                                                      | entry            | entry            |
| DateTimeInput                         | seam; spec: UIDatePicker, date picker, time picker                        | entry            | entry            |
| Dialog                                | ledger                                                                    | entry            | entry            |
| Divider                               | ledger                                                                    | no counterpart   | entry            |
| DockedBar                             | ledger                                                                    | entry            | no counterpart   |
| Drawer                                | spec: DrawerLayout, side-sheet                                            | no counterpart   | entry            |
| DropdownMenu                          | spec: PopupMenu, UIMenu                                                   | entry            | entry            |
| DropdownMenuDivider (in DropdownMenu) | spec: Material 3, UIMenu                                                  | via DropdownMenu | via DropdownMenu |
| DropdownMenuGroup (in DropdownMenu)   | spec: Material's, UIMenu                                                  | via DropdownMenu | via DropdownMenu |
| EmptyState                            | spec: ContentUnavailableView                                              | entry            | no counterpart   |
| FileInput                             | spec: Material's, UIMenu, action sheet                                    | no counterpart   | no counterpart   |
| FloatingHeader                        | ledger                                                                    | entry            | entry            |
| FloatingTabBar                        | spec: Material 3, NavigationBar, UITabBar                                 | entry            | entry            |
| IconBadge                             | ledger                                                                    | entry            | entry            |
| IconButton                            | ledger                                                                    | entry            | entry            |
| Item                                  | ledger                                                                    | entry            | entry            |
| LayoutPanel (in Layout)               | spec: UISplitViewController                                               | no counterpart   | no counterpart   |
| List                                  | ledger                                                                    | entry            | entry            |
| MobileNav                             | spec: navigation drawer                                                   | no counterpart   | entry            |
| MoreMenu                              | spec: UIMenu                                                              | entry            | entry            |
| NavHeadingMenu (in NavMenu)           | spec: PopupMenu, UIMenu                                                   | entry            | entry            |
| NumberInput                           | ledger                                                                    | no counterpart   | no counterpart   |
| PageDots (in Pager)                   | spec: UIPageControl, page control                                         | entry            | no counterpart   |
| Pager                                 | spec: page control                                                        | no counterpart   | no counterpart   |
| Pagination                            | spec: UIPageControl                                                       | entry            | no counterpart   |
| Popover                               | spec: UIPopoverPresentationController                                     | entry            | no counterpart   |
| ProgressBar                           | spec: ProgressBarAndroid, ProgressViewIOS                                 | entry            | entry            |
| RadioList                             | spec: RadioGroup                                                          | no counterpart   | entry            |
| SearchBar                             | ledger                                                                    | entry            | entry            |
| SearchField                           | spec: Material 3, Material's, UISearchBar                                 | entry            | entry            |
| SearchInput                           | spec: Material 3, UISearchBar, UISearchTextField                          | entry            | entry            |
| Section                               | spec: UITableView                                                         | no counterpart   | no counterpart   |
| SegmentedControl                      | seam; spec: Material's, UISegmentedControl, segmented button              | entry            | entry            |
| SelectableCard                        | ledger                                                                    | no counterpart   | entry            |
| Selector                              | spec: PopupMenu, UIMenu                                                   | entry            | entry            |
| SideNav                               | spec: Material's, NavigationDrawer, NavigationRail, UISplitViewController | entry            | entry            |
| Slider                                | seam; spec: Material's, UISlider                                          | entry            | entry            |
| Spinner                               | spec: ActivityIndicator                                                   | entry            | entry            |
| Stepper                               | seam                                                                      | no counterpart   | no counterpart   |
| Switch                                | seam; spec: Material switch, UISwitch                                     | entry            | entry            |
| Tab (in TabList)                      | spec: NavigationBar, UITabBar                                             | via TabList      | via TabList      |
| TabBar                                | spec: Material 3, NavigationBar, UITabBar                                 | entry            | entry            |
| TabList                               | spec: NavigationBar, TabRow, UISegmentedControl, UITabBar                 | entry            | entry            |
| TextArea                              | ledger                                                                    | entry            | entry            |
| TextInput                             | seam; spec: TextInputLayout, UITextField                                  | entry            | entry            |
| Thumbnail                             | ledger                                                                    | no counterpart   | no counterpart   |
| TimeInput                             | seam; spec: Material's, UIDatePicker, time picker                         | entry            | entry            |
| Toast                                 | spec: Snackbar, ToastAndroid                                              | no counterpart   | entry            |
| ToggleButton                          | ledger                                                                    | entry            | entry            |
| ToggleButtonGroup (in ToggleButton)   | spec: UISegmentedControl                                                  | entry            | entry            |
| Token                                 | ledger                                                                    | no counterpart   | entry            |
| Tokenizer                             | spec: token field                                                         | entry            | no counterpart   |
| Toolbar                               | spec: UIToolbar                                                           | entry            | entry            |
| Tooltip                               | spec: tooltipText                                                         | no counterpart   | entry            |
| TopNav                                | spec: UINavigationBar, top app bar                                        | entry            | entry            |
| TopNavMenu (in TopNav)                | spec: PopupMenu, UIMenu                                                   | entry            | entry            |
| TreeList                              | ledger                                                                    | entry            | no counterpart   |

## Entries

### ActionSheet

| Platform | Counterpart                                     | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UIAlertController (action sheet style)          | fallback | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 modal bottom sheet (list of actions) | always   | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Without the platform's action-sheet host the choices are a drawn hugging bottom sheet of library buttons, not the system's grouped translucent sheet with its separate Cancel card.
- **behaviour** — The drawn sheet can be closed from code; the system sheet cannot once shown (the host keeps that difference, so callers see both).

iOS sources: `packages/react-native/src/ActionSheet/ActionSheet.tsx`, `packages/react-native/src/coverage.json`

Android gaps:

- **appearance** — One choice is presented as the library's alert dialog; two or more as a drawn modal bottom sheet of buttons. Android has no action-sheet component, so the sheet's rows are Astryx buttons, not Material list items, and carry no icons.

Android sources: `packages/react-native/src/ActionSheet/ActionSheet.tsx`, `packages/react-native/src/coverage.json`

### AlertDialog

| Platform | Counterpart                                    | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIAlertController (alert style; SwiftUI alert) | always | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 basic dialog (AlertDialog)          | always | reviewed | visual                | Android 16  |

iOS gaps:

- **behaviour** — The action does not close the dialog (the design system's rule, so a loading action can stay open); the system alert dismisses on any button.
- **appearance** — Astryx's card, type and button looks (variants, a loading action) instead of the system alert's material, centred title and stacked system buttons.
- **behaviour** — Each button tracks its own press; the system alert (and core) tracks the buttons as one group where the highlight follows the finger.
- **a11y** — The dialog is not named by its title and description (React Native has no labelled-by relation); the system alert reads its title as the alert's name.

iOS sources: `packages/react-native/src/AlertDialog/AlertDialog.tsx`, `packages/react-native/src/coverage.json`, `docs/research/hig/audit.md`

Android gaps:

- **appearance** — Astryx's card radius, type and buttons (filled variants) instead of the Material dialog's 28 dp container and trailing text buttons.
- **behaviour** — The action does not close the dialog (the design system's rule); the caller closes it.

Android sources: `packages/react-native/src/AlertDialog/AlertDialog.tsx`, `packages/react-native/src/coverage.json`

### AppHeader

| Platform | Counterpart            | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UINavigationBar        | always | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 top app bar | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — The system bar is the navigator's to draw and takes only its own items; this header is drawn with the library's parts on the platform's glass and asks the platform for the scroll edge effect (a drawn page-colour band where that view is absent).
- **motion** — Scroll-linked motion (the large title rising away, the bar title fading in, the search capsule reshaping) is the library's interpolation of the scroll offset; under Reduce Motion each part swaps halfway.

iOS sources: `packages/react-native/src/AppHeader/AppHeader.tsx`

Android gaps:

- **appearance** — Drawn as the top app bar pattern (64 dp; large: an 88 dp expanded row collapsing with the scroll; the container turns muted once content passes under) from tokens, not the Material component.

Android sources: `packages/react-native/src/AppHeader/AppHeader.tsx`

### BarButton

| Platform | Counterpart                                 | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIBarButtonItem                             | always | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 top app bar action (icon button) | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A bar button item exists only inside a bar the system draws; the drawn button imitates the iOS 26 item (a 44 pt or 36 pt glass circle with a 20 pt glyph, a capsule for words) on the library's glass surface. The glass is the platform's glass view where present, else a solid stand-in.
- **behaviour** — The menu form opens the system menu only where the platform's menu host exists; otherwise the library's drawn popover.

iOS sources: `packages/react-native/src/BarButton/BarButton.tsx`

Android gaps:

- **appearance** — Drawn as the top app bar's icon button (48 dp target, 40 dp state layer, 24 dp glyph) from tokens; no Material theme attributes or motion scheme.

Android sources: `packages/react-native/src/BarButton/BarButton.tsx`

### BarButtonGroup

| Platform | Counterpart                                | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------ | ------ | -------- | --------------------- | ----------- |
| iOS      | UIBarButtonItemGroup (iOS 26 shared glass) | always | reviewed | api                   | iOS 26.2    |

iOS gaps:

- **appearance** — Neighbouring items share one drawn 44 pt glass capsule; the capsules blend in one glass group only where the platform's glass container view exists (iOS 26 UIGlassContainerEffect), else they stand apart.

iOS sources: `packages/react-native/src/BarButtonGroup/BarButtonGroup.tsx`

Android: no counterpart — Material 3 top app bar actions are individual icon buttons; there is no grouped bar item with a shared background.

### BarTitleCapsule

| Platform | Counterpart                                          | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UINavigationBar title view (Messages' contact title) | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 top app bar title                         | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Messages' contact title is the app's own title view on the system bar; the drawn capsule imitates it (a 36 pt chrome-glass capsule, a 20 pt picture, the bar title's type at its fixed size) on the library's glass surface. The glass is the platform's glass view where present, else the library's material; under Reduce Transparency and Increase Contrast a solid surface with an edge.
- **behaviour** — No morph from the conversation list's row as the thread opens (Messages grows the title out of the avatar); the capsule appears with the bar.

iOS sources: `packages/react-native/src/BarTitleCapsule/BarTitleCapsule.tsx`

Android gaps:

- **appearance** — Material's top app bar title is words only; the drawn row adds the leading picture on a transparent capsule (no glass, no fill) with a 48 dp target, and its words grow with the text size as Material's title does.

Android sources: `packages/react-native/src/BarTitleCapsule/BarTitleCapsule.tsx`

### BottomAccessory

| Platform | Counterpart             | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UITabAccessory (iOS 26) | always | reviewed | api                   | iOS 26.2    |

iOS gaps:

- **appearance** — A tab accessory belongs to a tab bar controller the system draws; the drawn capsule (48 pt expanded, 44 pt inline) imitates it on the library's glass surface above the drawn tab bar.
- **motion** — The move between the expanded and inline placements is the library's layout change, not the system's accessory morph.

iOS sources: `packages/react-native/src/BottomAccessory/BottomAccessory.tsx`

Android: no counterpart — Material 3 has no tab-bar accessory; the component draws a card above the navigation bar.

### BottomSheet

| Platform | Counterpart                                  | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | -------------------------------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UISheetPresentationController (system sheet) | fallback | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 modal bottom sheet                | always   | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — The drawn sheet imitates the system sheet's look (grabber, page radius, UIKit-style springs, rubber band, scrim tied to position) from tokens: no system material (iOS 26 glass on partial heights), no card effect behind a full-height page sheet, the theme's radius and shadow instead of the system's.
- **motion** — A covered drawn sheet recedes in place at its own height with a dim; the system tucks a covered sheet behind the new one from the large detent only. The replace handoff runs the design system's sequence (rise, align, fade), not UIKit's presentation.
- **behaviour** — Drawn sheets share one Modal window on iOS (React Native refuses a second sibling presentation), so a stacked sheet reads every context but its theme at the host's place.

iOS sources: `packages/react-native/src/BottomSheet/BottomSheet.shared.tsx`, `docs/architecture/upstream-gaps.md`, `docs/research/native-sheet-2026-11-05.md`, `docs/research/sheet-stack-switch-2026-11-06.md`

Android gaps:

- **appearance** — The drawn sheet keeps the iOS sheet's look (grabber, page radius, spring and rubber-band physics) on every platform rather than Material 3's 28 dp top corners and drag handle metrics; it keeps Material's behaviours (drag handle, scrim, back dismisses with the exit motion).

Android sources: `packages/react-native/src/BottomSheet/BottomSheet.shared.tsx`, `docs/architecture/upstream-gaps.md`

### Button

| Platform | Counterpart                                               | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | --------------------------------------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UIButton (UIButton.Configuration filled / tinted / plain) | default | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 Button (filled / tonal / text)                 | default | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Astryx shapes, type and fills from tokens instead of the system's filled, tinted and plain configurations; a floating button draws the theme's shadow, not iOS 26 Liquid Glass (the native path takes glass).
- **motion** — Press feedback is a 0.98 shrink with the platform overlay; the system button dims its content and plays no scale.
- **appearance** — Loading and disabled looks are the design system's (a spinner in place of the label, a muted fill), not the system's activity indicator and disabled tint.

iOS sources: `packages/react-native/src/Button/Button.tsx`, `packages/react-native/src/platform/presentation/controls.ts`, `docs/architecture/upstream-gaps.md`, `docs/research/hig/audit.md`

Android gaps:

- **appearance** — Astryx shapes, type and fills instead of Material 3's full-round filled, tonal and text buttons and their colour roles.
- **motion** — The press scale never draws on Android (the ripple does); Material 3 has no press scale, so the ripple-only press is the closer feel, by accident of the renderer rather than by rule.

Android sources: `packages/react-native/src/Button/Button.tsx`, `packages/react-native/src/platform/presentation/controls.ts`, `docs/architecture/upstream-gaps.md`, `docs/research/hig/audit.md`

### ButtonGroup

| Platform | Counterpart                         | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 button group (connected) | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 button group (connected) is documented yet.

Android sources: `packages/react-native/src/ButtonGroup/ButtonGroup.tsx`, `docs/research/component-gaps-2026-11-05.md`

iOS: no counterpart — UISegmentedControl is a selector, not a group of actions; UIKit has no connected action group.

### Calendar

| Platform | Counterpart                               | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UICalendarView (single or multiple dates) | always | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 date picker (calendar view)    | always | reviewed | visual                | Android 16  |

iOS gaps:

- **behaviour** — An inline month grid with range mode, week numbers, outside days and several months at once is beyond the system calendar view (single or multiple dates, no span), so the grid is drawn; the system view could serve single-date mode only.
- **appearance** — Day discs, weekday heads and the month header are the design system's and fit the width they are given; the system calendar keeps fixed cell sizes and its own type.

iOS sources: `packages/react-native/src/Calendar/Calendar.tsx`, `docs/research/input-controls-audit-2026-11-06.md`

Android gaps:

- **appearance** — The Material date picker is a dialog, not an inline grid; the inline Astryx grid keeps its own header, day discs and range fill and has no Material text-input mode.

Android sources: `packages/react-native/src/Calendar/Calendar.tsx`, `docs/research/input-controls-audit-2026-11-06.md`

### Card

| Platform | Counterpart                                    | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Card (elevated / filled / outlined) | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 Card (elevated / filled / outlined) is documented yet.

Android sources: `packages/react-native/src/Card/Card.tsx`

iOS: no counterpart — iOS has no card control; grouped content sits on the system's grouped backgrounds, which are a list style, not a component.

### Carousel

| Platform | Counterpart         | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------- | ------ | -------- | --------------------- | ----------- |
| Android  | Material 3 Carousel | always | reviewed | visual                | Android 16  |

Android gaps:

- **appearance** — A horizontal scroll view of items sized by the library's rules (auto, peek, shelf, page) with optional page dots; Material's carousel masks items into its multi-browse and hero shapes as they scroll, which the drawn row does not.

Android sources: `packages/react-native/src/Carousel/Carousel.tsx`, `docs/architecture/upstream-gaps.md`

iOS: no counterpart — iOS has no carousel component; horizontal paging is the scroll view, which the component already uses.

### ChatLayout (in Chat)

| Platform | Counterpart                                                                                        | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | -------------------------------------------------------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIKit inputAccessoryView (the keyboard-attached input bar iOS 26.2 Messages docks its composer in) | always | reviewed | behavioural           | iOS 26.2    |

iOS gaps:

- **motion** — restingDockInset's width change after an interactive dismissal dragged fully off screen starts when the keyboard leaves, not at the touch-up. Messages (its composer is the keyboard's input accessory, so the keyboard stays up until the finger lifts) holds the keyboard-up width through the drag and runs the change over ~0.3 s from the touch-up (cloud capture new-348b). The library's dock is not an input accessory: UIKit completes the dismissal and ends the transcript's touch as soon as the keyboard is off screen while the finger still holds (dock trace, cloud capture new-363c: at the width commit the transcript's pan is back to possible, tracking is false and the dock's passive finger counter reads 0), so nothing in the app can see the finger; the change then runs Messages' touch-up spring from that moment (up to ~0.7 s before the finger lifts). Every other path matches: a show or hide moves the width with the keyboard frame for frame, a cancelled drag changes nothing, and a side change that lands while the transcript still has the finger waits for the touch-up.

iOS sources: `packages/react-native/src/Chat/ChatLayout.tsx`, `packages/react-native/src/KeyboardAccessoryView/KeyboardAccessoryView.tsx`, `packages/react-native/platform/ios/keyboard/AstryxKeyboardDockView.mm`, `packages/react-native/platform/ios/keyboard/AstryxDockSideAnimator.mm`

Android: no counterpart — Android has no keyboard-attached input bar control: an app pads its layout by the IME's insets (WindowInsetsAnimation), which the library's Android keyboard dock does on the UI thread; restingDockInset is not applied there (dockInset in both states).

### CheckboxInput

| Platform | Counterpart         | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Checkbox | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 Checkbox is documented yet.

Android sources: `packages/react-native/src/CheckboxInput/CheckboxInput.tsx`

iOS: no counterpart — iOS has no checkbox control (SwiftUI's checkbox toggle style is macOS-only); a toggle row or a checkmark list is the iOS pattern.

### Chip

| Platform | Counterpart                                     | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Chips (filter / assist / suggestion) | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 Chips (filter / assist / suggestion) is documented yet.

Android sources: `packages/react-native/src/Chip/Chip.tsx`, `docs/research/component-gaps-2026-11-05.md`

iOS: no counterpart — iOS has no chip control; filter and assist chips are a Material pattern.

### ClickableCard

| Platform | Counterpart                 | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | --------------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Card (clickable) | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 Card (clickable) is documented yet.

Android sources: `packages/react-native/src/ClickableCard/ClickableCard.tsx`

iOS: no counterpart — iOS has no card control; grouped content sits on the system's grouped backgrounds.

### Collapsible

| Platform | Counterpart             | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | SwiftUI DisclosureGroup | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against SwiftUI DisclosureGroup is documented yet.

iOS sources: `packages/react-native/src/Collapsible/Collapsible.tsx`, `docs/swiftui-component-style-map/swiftui-component-style-map.json`

Android: no counterpart — Material 3 has no disclosure component; an expandable list is a pattern built from list items.

### ContextMenu

| Platform | Counterpart                       | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | --------------------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UIContextMenuInteraction (UIMenu) | fallback | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 Menu (context menu)    | always   | reviewed | visual                | Android 16  |

iOS gaps:

- **motion** — The drawn menu (no menu host, or rows the system menu cannot describe) opens without the system's lifted preview of the pressed content and its dimmed backdrop.
- **behaviour** — No press-drag-release selection: the finger lifts, then taps a row. The library reads the long press itself from raw touches.

iOS sources: `packages/react-native/src/ContextMenu/ContextMenu.tsx`, `packages/react-native/src/DropdownMenu/internal/presentation.ts`, `docs/research/hig/audit.md`

Android gaps:

- **appearance** — The menu is the library's drawn surface (Astryx rows, radius and shadow), not the platform's popup menu; Android has no system menu host in this library.

Android sources: `packages/react-native/src/ContextMenu/ContextMenu.tsx`, `packages/react-native/src/DropdownMenu/internal/presentation.ts`

### DateInput

| Platform | Counterpart                                 | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UIDatePicker (compact / inline / wheels)    | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 date picker (MaterialDatePicker) | default | reviewed | visual                | Android 16  |

iOS gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx field and sheet calendar shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **appearance** — The drawn surface is a bordered typed field with a calendar glyph that opens the Astryx calendar in a sheet; the system shows a compact pill in the system's date style that opens its own popover calendar.
- **behaviour** — The drawn field can be empty and typed into with the system keyboard; the system picker always holds a value (the native path draws a placeholder pill for the empty state).
- **dynamic-type** — The drawn field scales with the text size through the design system's ramp; the pill follows Dynamic Type with the system's own metrics.

iOS sources: `packages/react-native/src/DateInput/DateInput.tsx`, `packages/react-native/src/Calendar/internal/presentation.ts`, `docs/research/input-controls-audit-2026-11-06.md`, `docs/architecture/upstream-gaps.md`

Android gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx field and sheet calendar shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **appearance** — The drawn surface opens the Astryx calendar in a drawn bottom sheet; the Material picker is a dialog with its own header, calendar and text-input mode, coloured from the app's Material theme (so a theme switched at run time does not reach it).

Android sources: `packages/react-native/src/DateInput/DateInput.tsx`, `docs/research/input-controls-audit-2026-11-06.md`, `docs/architecture/upstream-gaps.md`

### DateRangeInput

| Platform | Counterpart                                                                              | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------------------------------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | Two UIDatePicker compact pills (the Calendar app's Starts / Ends rows) in a system sheet | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 date range picker (MaterialDatePicker range)                                  | default | reviewed | visual                | Android 16  |

iOS gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx range calendar shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **behaviour** — iOS has no system range picker. The drawn surface is the Astryx range calendar (both ends on one grid, presets, span limits, non-Gregorian calendars); the native path composes two compact pickers, so presets and limits always keep the drawn calendar.

iOS sources: `packages/react-native/src/DateRangeInput/DateRangeInput.tsx`, `docs/architecture/upstream-gaps.md`, `docs/research/input-controls-audit-2026-11-06.md`

Android gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx range calendar shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **behaviour** — Presets, span limits and non-Gregorian calendars keep the drawn Astryx range calendar; the Material range picker shows none of them.
- **appearance** — The drawn calendar is a bottom sheet with the design system's grid; the Material range picker is a full-screen dialog with scrolling months.

Android sources: `packages/react-native/src/DateRangeInput/DateRangeInput.tsx`, `docs/architecture/upstream-gaps.md`

### DateTimeInput

| Platform | Counterpart                             | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | --------------------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UIDatePicker (date and time mode)       | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 date picker then time picker | default | reviewed | visual                | Android 16  |

iOS gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx segments shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **appearance** — Two typed segments (date, time) with glyphs instead of the system's single compact control that draws two pills.
- **behaviour** — Seconds and a time increment the system cannot step by keep the drawn segments; the system picker has neither.

iOS sources: `packages/react-native/src/DateTimeInput/DateTimeInput.tsx`, `docs/research/input-controls-audit-2026-11-06.md`, `docs/architecture/upstream-gaps.md`

Android gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx segments shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **behaviour** — The drawn surface edits both parts in place; Android has no combined control, so the native path runs the date dialog then the time dialog and clamps a time outside the bounds.

Android sources: `packages/react-native/src/DateTimeInput/DateTimeInput.tsx`, `docs/architecture/upstream-gaps.md`

### Dialog

| Platform | Counterpart                                                                     | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | System sheet / full-screen cover (UISheetPresentationController, SwiftUI sheet) | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 dialog (basic / full-screen)                                         | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A centred drawn card over a scrim inside a transparent system Modal; iOS presents comparable content as a sheet or full-screen cover with the system material and card effect.
- **behaviour** — An informational dialog dismisses on a scrim tap, Android back or the screen reader's escape; a system sheet dismisses by a swipe down, which the drawn card has no gesture for.

iOS sources: `packages/react-native/src/Dialog/Dialog.tsx`, `docs/research/hig/audit.md`

Android gaps:

- **appearance** — The design system's card radius, inset and type instead of the Material dialog's 28 dp container and headline/body roles; the full-screen variant slides up like Material's but keeps Astryx chrome.

Android sources: `packages/react-native/src/Dialog/Dialog.tsx`

### Divider

| Platform | Counterpart        | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ------------------ | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Divider | always | unreviewed | none                  | —           |

Android: unreviewed — no gap against Material 3 Divider is documented yet.

Android sources: `packages/react-native/src/Divider/Divider.tsx`

iOS: no counterpart — UIKit has no divider view (table separators belong to the table); SwiftUI's Divider is a plain hairline with nothing to accept.

### DockedBar

| Platform | Counterpart             | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UITabAccessory (iOS 26) | fallback | reviewed | api                   | iOS 26.2    |

iOS gaps:

- **appearance** — Where the navigation tier's native tabs are absent the floating bar is drawn (inset, container radius, medium shadow, surface material) instead of the system tab accessory's glass.

iOS sources: `packages/react-native/src/DockedBar/DockedBar.tsx`

Android: no counterpart — Android has no persistent bar docked above the navigation bar; Material 3's pattern is drawn.

### Drawer

| Platform | Counterpart                                     | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| Android  | Material 3 modal navigation drawer / side sheet | always | reviewed | visual                | Android 16  |

Android gaps:

- **appearance** — A drawn panel slid in over a scrim inside a system Modal, with the design system's width budget (400 dp; below 640 dp the window less a 56 dp reveal); Material's drawer is 360 dp with its own container shape and the side sheet has a header and divider.

Android sources: `packages/react-native/src/Drawer/Drawer.tsx`, `docs/research/hig/audit.md`

iOS: no counterpart — iOS has no side sheet or navigation drawer; a hamburger drawer is a Material pattern (the interaction audit keeps it for Android and web parity).

### DropdownMenu

| Platform | Counterpart                | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | -------------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UIMenu (pull-down button)  | fallback | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 Menu (dropdown) | always   | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A menu with a React header or footer, rows the system menu cannot describe as data, or no menu host draws the library's anchored popover (Astryx rows, radius, shadow) instead of the system menu's material and row metrics.
- **motion** — The drawn menu fades and scales from its anchor on the theme's motion; the system menu's spring, dimming and scroll-into-view are UIKit's only on the native path.

iOS sources: `packages/react-native/src/DropdownMenu/DropdownMenu.tsx`, `packages/react-native/src/DropdownMenu/internal/presentation.ts`, `docs/research/native-overlays-2026-11-05.md`

Android gaps:

- **appearance** — Android has no system menu host in this library: every menu is the drawn anchored surface, or a bottom sheet on a compact window, instead of Material's elevated dropdown menu.

Android sources: `packages/react-native/src/DropdownMenu/DropdownMenu.tsx`, `packages/react-native/src/DropdownMenu/internal/presentation.ts`, `docs/architecture/upstream-gaps.md`

### EmptyState

| Platform | Counterpart                                                                | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | -------------------------------------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UIContentUnavailableConfiguration (SwiftUI ContentUnavailableView, iOS 17) | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UIContentUnavailableConfiguration (SwiftUI ContentUnavailableView, iOS 17) is documented yet.

iOS sources: `packages/react-native/src/EmptyState/EmptyState.tsx`

Android: no counterpart — Material 3 has no empty-state component.

### FloatingHeader

| Platform | Counterpart                               | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UINavigationBar (large title)             | always | reviewed   | behavioural           | iOS 26.2    |
| Android  | Material 3 large top app bar (collapsing) | always | unreviewed | visual                | —           |

iOS gaps:

- **motion** — The system's large title collapses into a bar with a background and keeps its buttons in place; this header has no bar and morphs its controls as the content scrolls (every motion an interpolation of the scroll offset).
- **appearance** — With the platform's glass view (iOS 26) each part's glass reshapes natively between its rest and collapsed frames; without it the drawn glass moves by transforms and fades, and the collapsed title pill fades in at its collapsed width.

iOS sources: `packages/react-native/src/FloatingHeader/FloatingHeader.tsx`

Android: unreviewed — no gap against Material 3 large top app bar (collapsing) is documented yet.

Android sources: `packages/react-native/src/FloatingHeader/FloatingHeader.tsx`

### FloatingTabBar

| Platform | Counterpart                        | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UITabBar (iOS 26 floating tab bar) | always | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 Navigation bar          | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A 62 pt glass pill of tabs with a separate accessory circle beside it, which the system bar cannot hold; the glass is the platform's glass view and container where present, else a solid stand-in.
- **behaviour** — The bar never minimizes on scroll (the system bar does); a badge may be a dot or a count where the system badges with text only.

iOS sources: `packages/react-native/src/FloatingTabBar/FloatingTabBar.tsx`

Android gaps:

- **appearance** — Drawn as the navigation bar pattern (equal tabs, the selected glyph in a neutral active indicator) with the accessory as a floating action button above its end; no Material theme attributes.

Android sources: `packages/react-native/src/FloatingTabBar/FloatingTabBar.tsx`

### IconBadge

| Platform | Counterpart                  | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UITabBarItem badge           | always | reviewed | none                  | iOS 26.2    |
| Android  | Material 3 Badge (BadgedBox) | always | reviewed | none                  | Android 16  |

iOS gaps:

- **appearance** — The system badge is bound to its own bar item; this badge is drawn on any anchor (icon, avatar, tab glyph) with a ring, a dot form and a capped count.

iOS sources: `packages/react-native/src/IconBadge/IconBadge.tsx`

Android gaps:

- **appearance** — Material's badge is bound to its own bars; this badge is drawn on any anchor with a ring, a dot form and a capped count.

Android sources: `packages/react-native/src/IconBadge/IconBadge.tsx`

### IconButton

| Platform | Counterpart                                                   | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIButton (plain or filled configuration with an image)        | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 icon button (standard / filled / tonal / outlined) | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Square or circle, fill and glyph from tokens (Button's engine) instead of the system's plain or filled image button; the floating glass form is opt-in (`surface="glass"`: a circle at least the 44 pt target, 48 pt at xl, on the platform's glass material) rather than the system's default for a bar button.
- **motion** — Press feedback is Button's 0.98 shrink with the platform overlay; the system button dims its image and plays no scale.

iOS sources: `packages/react-native/src/IconButton/IconButton.tsx`, `packages/react-native/src/IconButton/IconButton.styles.ts`, `packages/react-native/src/Button/Button.tsx`, `docs/architecture/upstream-gaps.md`, `docs/research/hig/audit.md`

Android gaps:

- **appearance** — Square sizes and fills from tokens instead of Material's 40 dp state layer in a 48 dp target with its colour roles; the ripple is the platform's, the press scale never draws on Android (Material has none).

Android sources: `packages/react-native/src/IconButton/IconButton.tsx`, `packages/react-native/src/IconButton/IconButton.styles.ts`, `docs/research/hig/audit.md`

### Item

| Platform | Counterpart                                                | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UITableViewCell / UICollectionViewListCell (swipe actions) | always | reviewed   | behavioural           | iOS 26.2    |
| Android  | Material 3 list item                                       | always | unreviewed | visual                | —           |

iOS gaps:

- **behaviour** — Swipe actions run on the platform's UI-thread swipe row where the controls capability is installed and on a drawn responder otherwise; outside a system list the row cannot take the system's own swipe configuration.
- **behaviour** — A row press cancels when the finger travels past the slop (the library owns that rule); the system cell unhighlights only when the scroll view starts panning.

iOS sources: `packages/react-native/src/Item/Item.tsx`, `docs/architecture/upstream-gaps.md`, `docs/research/hig/audit.md`

Android: unreviewed — no gap against Material 3 list item is documented yet.

Android sources: `packages/react-native/src/Item/Item.tsx`

### List

| Platform | Counterpart                                | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------ | ------ | ---------- | --------------------- | ----------- |
| iOS      | UITableView / UICollectionView list layout | always | unreviewed | visual                | —           |
| Android  | Material 3 Lists                           | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UITableView / UICollectionView list layout is documented yet.

iOS sources: `packages/react-native/src/List/List.tsx`, `docs/swiftui-component-style-map/swiftui-component-style-map.json`

Android: unreviewed — no gap against Material 3 Lists is documented yet.

Android sources: `packages/react-native/src/List/List.tsx`

### MobileNav

| Platform | Counterpart                        | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------- | ------ | -------- | --------------------- | ----------- |
| Android  | Material 3 modal navigation drawer | always | reviewed | visual                | Android 16  |

Android gaps:

- **appearance** — Drawer's panel (the design system's width rule and rows) rather than Material's 360 dp drawer with active-indicator items.

Android sources: `packages/react-native/src/MobileNav/MobileNav.tsx`, `docs/research/hig/audit.md`

iOS: no counterpart — iOS navigation is tab bars and sidebars; there is no system navigation drawer.

### MoreMenu

| Platform | Counterpart                            | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | -------------------------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UIMenu (pull-down from an icon button) | fallback | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 Menu (overflow)             | always   | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — As DropdownMenu: without a menu host, or with rows the system menu cannot describe, the library's drawn popover opens from the icon button instead of the system menu.

iOS sources: `packages/react-native/src/MoreMenu/MoreMenu.tsx`, `packages/react-native/src/DropdownMenu/internal/presentation.ts`

Android gaps:

- **appearance** — As DropdownMenu: the drawn anchored surface, or a bottom sheet on a compact window, instead of Material's overflow menu.

Android sources: `packages/react-native/src/MoreMenu/MoreMenu.tsx`, `packages/react-native/src/DropdownMenu/internal/presentation.ts`

### NavHeadingMenu (in NavMenu)

| Platform | Counterpart                       | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | --------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIMenu (pull-down from a heading) | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 Menu (dropdown)        | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — The rows are the library's drawn menu rows in the heading's popover or sheet, never the system menu: the heading menus do not take the system-menu host.

iOS sources: `packages/react-native/src/NavMenu/NavHeadingMenu.tsx`

Android gaps:

- **appearance** — Drawn menu rows in the library's popover or a bottom sheet instead of Material's elevated dropdown menu.

Android sources: `packages/react-native/src/NavMenu/NavHeadingMenu.tsx`

### PageDots (in Pager)

| Platform | Counterpart   | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIPageControl | always | reviewed | visual                | iOS 26.2    |

iOS gaps:

- **motion** — The long dot grows over the theme's fast duration on the JavaScript driver (at once under Reduce Motion); the system control swaps its current indicator with its own animation.
- **behaviour** — A press on the row is the press surface (one adjustable element); the system control's taps on either half step the page and it can scrub continuously.

iOS sources: `packages/react-native/src/Pager/PageDots.tsx`

Android: no counterpart — Android has no page control; Material 3 pagers and carousels carry no indicator component.

### Pagination

| Platform | Counterpart                      | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | -------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UIPageControl (the dots variant) | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UIPageControl (the dots variant) is documented yet.

iOS sources: `packages/react-native/src/Pagination/Pagination.tsx`

Android: no counterpart — Material 3 has no pagination component.

### Popover

| Platform | Counterpart                                       | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIPopoverPresentationController (SwiftUI popover) | always | reviewed | behavioural           | iOS 26.2    |

iOS gaps:

- **appearance** — The anchored surface floats in the library's layer, not in a system popover: no system material, arrow or dimming.
- **behaviour** — On a compact window (under 768 by 500 dp) the adaptive presentation is the library's bottom sheet; the system adapts a popover to a full-screen or sheet presentation on its own rules.

iOS sources: `packages/react-native/src/Popover/Popover.tsx`, `packages/react-native/src/Popover/Popover.styles.ts`, `docs/architecture/upstream-gaps.md`, `docs/research/hig/audit.md`

Android: no counterpart — Material 3 has no popover; its anchored surfaces are menus and tooltips, and the compact presentation is a sheet.

### ProgressBar

| Platform | Counterpart                          | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------ | ------ | ---------- | --------------------- | ----------- |
| iOS      | UIProgressView                       | always | unreviewed | visual                | —           |
| Android  | Material 3 linear progress indicator | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UIProgressView is documented yet.

iOS sources: `packages/react-native/src/ProgressBar/ProgressBar.tsx`, `docs/swiftui-component-style-map/swiftui-component-style-map.json`

Android: unreviewed — no gap against Material 3 linear progress indicator is documented yet.

Android sources: `packages/react-native/src/ProgressBar/ProgressBar.tsx`

### RadioList

| Platform | Counterpart             | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Radio button | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 Radio button is documented yet.

Android sources: `packages/react-native/src/RadioList/RadioList.tsx`

iOS: no counterpart — iOS has no radio button; single choice is a checkmark list or an inline picker.

### SearchBar

| Platform | Counterpart                                                | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UISearchBar / UISearchTextField (iOS 26 search in the bar) | always | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 Search bar                                      | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A 44 pt glass capsule that collapses into a circle, drawn on the library's glass; the system search field exists only in a bar the system draws (or as a plain field with no glass and no collapse). The text itself is React Native's text input.
- **motion** — The collapse reshapes the platform's glass view where present; otherwise the capsule fades out as the circle fades in.

iOS sources: `packages/react-native/src/SearchBar/SearchBar.tsx`

Android gaps:

- **appearance** — Drawn as the search bar pattern (56 dp muted capsule; collapsed, a 48 dp icon button); no Material search view with its docked results.

Android sources: `packages/react-native/src/SearchBar/SearchBar.tsx`

### SearchField

| Platform | Counterpart                        | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UISearchTextField                  | always | unreviewed | visual                | —           |
| Android  | Material 3 Search bar (field form) | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UISearchTextField is documented yet.

iOS sources: `packages/react-native/src/SearchField/SearchField.tsx`

Android: unreviewed — no gap against Material 3 Search bar (field form) is documented yet.

Android sources: `packages/react-native/src/SearchField/SearchField.tsx`

### SearchInput

| Platform | Counterpart                        | Drawn   | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------- | ------- | ---------- | --------------------- | ----------- |
| iOS      | UISearchTextField                  | default | unreviewed | visual                | —           |
| Android  | Material 3 Search bar (field form) | default | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UISearchTextField is documented yet.

iOS sources: `packages/react-native/src/SearchInput/SearchInput.tsx`, `packages/react-native/src/SearchField/internal/SearchBox.tsx`

Android: unreviewed — no gap against Material 3 Search bar (field form) is documented yet.

Android sources: `packages/react-native/src/SearchInput/SearchInput.tsx`, `packages/react-native/src/SearchField/internal/SearchBox.tsx`

### SegmentedControl

| Platform | Counterpart                 | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | --------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UISegmentedControl          | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 Segmented button | always  | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Drawn by default (track, raised pill and type from tokens). UISegmentedControl draws only under a native opt-in (a theme that prefers platform controls, iOS Default, or the provider's nativePresentation), below AX1, while its titles fit, and without a disabled reason.
- **motion** — The drawn selection moves at once; the system control slides its selected segment (the native path is UIKit's).
- **behaviour** — On the drawn control, dragging the selected segment to another one does not carry the selection; a tap selects.
- **a11y** — Drawn: each segment is its own screen-reader element (a radio in a group); the system control reads as one element with the selected segment's position.
- **dynamic-type** — At AX1 and up, or whenever a title would not fit, the drawn control is used and segments that do not fit wrap onto a new row; the system control keeps 13 pt titles in one row (its Large Content Viewer serves large text) and cuts a scaled title.

iOS sources: `packages/react-native/src/SegmentedControl/SegmentedControl.tsx`, `packages/react-native/platform/src/controls/NativeSegmentedControl.tsx`, `packages/react-native/platform/ios/controls/AstryxSegmentedControl.mm`, `packages/react-native/src/platform/presentation/controls.ts`, `packages/react-native/src/coverage.json`, `docs/research/input-controls-audit-2026-11-06.md`

Android gaps:

- **appearance** — Material's segmented buttons are an outlined row of equal buttons with a check on the selected one; the drawn control keeps the design system's muted track and raised pill, which is closer to the web control than to Material.
- **motion** — The selection moves at once (Material animates the selected container).

Android sources: `packages/react-native/src/SegmentedControl/SegmentedControl.tsx`, `docs/research/input-controls-audit-2026-11-06.md`

### SelectableCard

| Platform | Counterpart                  | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 Card (selectable) | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 Card (selectable) is documented yet.

Android sources: `packages/react-native/src/SelectableCard/SelectableCard.tsx`

iOS: no counterpart — iOS has no card control; a selectable card is a list-selection pattern on iOS.

### Selector

| Platform | Counterpart                      | Drawn    | Status   | Re-check per OS major | Reviewed at |
| -------- | -------------------------------- | -------- | -------- | --------------------- | ----------- |
| iOS      | UIMenu (pop-up button)           | fallback | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 exposed dropdown menu | always   | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Only a short plain list (no search, no clear button, not loading) under an iOS menu style opens as the system menu; longer, searchable or clearable lists, and the default style, open the drawn anchored panel or a bottom sheet instead of the system pop-up menu.

iOS sources: `packages/react-native/src/Selector/Selector.shared.tsx`, `docs/research/native-overlays-2026-11-05.md`, `docs/research/hig/audit.md`

Android gaps:

- **appearance** — The control box is the design system's field with a chevron and the options a drawn anchored panel or a bottom sheet (menu style); Material's exposed dropdown is a text field with an anchored menu.

Android sources: `packages/react-native/src/Selector/Selector.shared.tsx`

### SideNav

| Platform | Counterpart                                                 | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UISplitViewController sidebar (SwiftUI NavigationSplitView) | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 Navigation drawer / Navigation rail              | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A fixed 260 dp column (the web default) with a collapsible icon rail, drawn with the design system's rows; the system sidebar is a navigation container with its own column width, material and selection rows.

iOS sources: `packages/react-native/src/SideNav/SideNav.tsx`, `docs/architecture/upstream-gaps.md`

Android gaps:

- **appearance** — The collapsed rail and the expanded column are the design system's (260 dp, Astryx rows and hairlines), not Material's 80 dp rail with active indicators or its 360 dp drawer.

Android sources: `packages/react-native/src/SideNav/SideNav.tsx`, `docs/architecture/upstream-gaps.md`

### Slider

| Platform | Counterpart       | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | ----------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UISlider          | default | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 Slider | always  | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Drawn by default: track, fill, marks and thumb from tokens. UISlider draws only under a native opt-in (a theme that prefers platform controls, iOS Default, or the provider's nativePresentation) and only for the shapes it has: horizontal, no marks, no disabled reason, and the tooltip value only under a platform-preferring theme (where it shows no bubble, as iOS).
- **motion** — The drawn thumb moves per responder move and a release does not coast; on the native path the thumb is UIKit's (moving the drawn thumb onto the native drag primitive is a follow-up).
- **haptics** — The drawn slider plays only the edge moment at its ends; the native path plays none of its own (UIKit's).
- **appearance** — Marks, the vertical orientation, the tooltip bubble under an Astryx-designed theme and a disabled reason keep the drawn slider (UISlider has no marks, no vertical form, no value bubble, no place for the reason).

iOS sources: `packages/react-native/src/Slider/Slider.tsx`, `packages/react-native/platform/src/controls/NativeSlider.tsx`, `packages/react-native/platform/ios/controls/AstryxNativeSlider.mm`, `packages/react-native/src/platform/presentation/controls.ts`, `packages/react-native/src/coverage.json`, `docs/research/input-controls-audit-2026-11-06.md`

Android gaps:

- **appearance** — Material's slider draws a tall inset track with a gap around a handle bar and tick marks; the drawn control keeps the design system's thin track, round thumb and tooltip value bubble.
- **behaviour** — Range mode is not offered (the mixed value type has no portable form); Material's range slider is not reachable either way.

Android sources: `packages/react-native/src/Slider/Slider.tsx`, `docs/research/input-controls-audit-2026-11-06.md`

### Spinner

| Platform | Counterpart                                            | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------------------ | ------ | -------- | --------------------- | ----------- |
| iOS      | UIActivityIndicatorView                                | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 circular progress indicator (indeterminate) | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — The system indicator draws its petal wheel in two sizes only; the drawn ring meets the design system's four sizes, arc and shades (border arcs turned on the native driver).

iOS sources: `packages/react-native/src/Spinner/Spinner.tsx`

Android gaps:

- **motion** — A constant-speed turn of a fixed arc; Material's indeterminate indicator grows and shrinks its arc as it turns.

Android sources: `packages/react-native/src/Spinner/Spinner.tsx`

### Switch

| Platform | Counterpart               | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UISwitch (SwiftUI Toggle) | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 Switch         | default | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — Drawn by default: core's track and thumb boxes from tokens (a pill, or square under a theme whose full radius is none). The system switch draws only under a native opt-in (a theme that prefers platform controls, or the provider's nativePresentation) and only where the full radius is a pill.
- **motion** — The drawn thumb slides at the theme's fast duration (at once under Reduce Motion); the system switch slides on its own curve and widens the thumb while pressed.
- **behaviour** — The drawn thumb drags as UISwitch's does (it follows the finger; a release past the midpoint or a flick commits, with one change event; a tap and the screen reader's activate toggle as before). The release thresholds are the Material switch's (the midpoint, or 125 dp/s), since UISwitch's are not public, and a drag that starts in the screen-edge back-swipe band yields to the system's back swipe.
- **sizing** — The drawn track and thumb follow the design system's size steps; the system switch keeps its platform metrics whatever `size` asks.
- **haptics** — A tap or a drag's commit plays the library's toggle moment through the platform's haptics module where present; the system switch plays its own feedback always.

iOS sources: `packages/react-native/src/Switch/Switch.shared.tsx`, `packages/react-native/src/Switch/Switch.styles.ts`, `packages/react-native/src/Switch/internal/drag.ts`, `packages/react-native/src/coverage.json`, `docs/architecture/upstream-gaps.md`, `docs/research/input-controls-audit-2026-11-06.md`

Android gaps:

- **appearance** — Drawn by default: core's track and thumb boxes from tokens, not Material 3's larger switch with the icon in its handle. Under a native opt-in the system switch React Native provides is the AppCompat switch, not Material 3's.
- **motion** — The drawn thumb slides at the theme's fast duration (at once under Reduce Motion); Material's handle grows on press and its track recolours with the state layer.
- **behaviour** — The drawn thumb drags as Material's does (it follows the finger; a release past the midpoint or a 125 dp/s flick commits, with one change event; a tap and the screen reader's activate toggle as before). A drag that starts in the system back-gesture zone at a screen edge yields to the back gesture.

Android sources: `packages/react-native/src/Switch/Switch.shared.tsx`, `packages/react-native/src/Switch/Switch.styles.ts`, `packages/react-native/src/Switch/internal/drag.ts`, `packages/react-native/src/coverage.json`, `docs/research/input-controls-audit-2026-11-06.md`

### TabBar

| Platform | Counterpart               | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UITabBar (iOS 26)         | always | reviewed | api                   | iOS 26.2    |
| Android  | Material 3 Navigation bar | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — The system tab bar is a router's to draw and cannot hold a separate accessory circle beside the pill; this bar is drawn on the library's chrome glass (the platform's glass view and container where present, else a solid stand-in).
- **motion** — Minimizing follows the screen's scroll through the library's springs; the system bar's minimize is UIKit's. With the platform's glass view the pill's glass springs between layouts; without it the layouts swap.
- **a11y** — Minimize never runs while a screen reader is on so every tab stays reachable; the system bar exposes its minimized state to the reader itself.

iOS sources: `packages/react-native/src/TabBar/TabBar.tsx`

Android gaps:

- **appearance** — Drawn as the navigation bar pattern (equal tabs, the selected glyph in a neutral active indicator) with the accessory as a floating action button; minimize slides the bar away on the native driver instead of Material's hide-on-scroll behaviour.

Android sources: `packages/react-native/src/TabBar/TabBar.tsx`

### TabList

| Platform | Counterpart                                                                        | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------------------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UITabBar (the fill layout with icon tabs) / UISegmentedControl (in-page switching) | always | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 Tabs (TabRow)                                                           | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — A content tab strip with an accent underline (the Material pattern) on iOS too; the platform switches in-page views with a segmented control and app sections with the tab bar. The fill layout with icon tabs draws a phone tab bar (glyph above a supporting label, accent tint, no underline).
- **motion** — The underline slides to the selected tab on the theme's motion and stays still under Reduce Motion; the system controls have no underline.
- **a11y** — The strip carries no tab-list trait on iOS (React Native maps none); tabs expose their selected state and position.

iOS sources: `packages/react-native/src/TabList/TabList.tsx`, `docs/research/hig/audit.md`, `docs/research/hig/rules.md`

Android gaps:

- **appearance** — The strip, underline and tab type come from tokens rather than Material's tab row with its primary indicator and scrollable-tabs metrics; an overflowing strip scrolls with no edge fades.

Android sources: `packages/react-native/src/TabList/TabList.tsx`

### TextArea

| Platform | Counterpart                       | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | --------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UITextView                        | always | reviewed   | behavioural           | iOS 26.2    |
| Android  | Material 3 text field (multiline) | always | unreviewed | visual                | —           |

iOS gaps:

- **dynamic-type** — React Native's text inputs do not use UIKit's Dynamic Type mechanism: the view's font is a fixed point size times React Native's own text-size multiplier, set from JavaScript, and `adjustsFontForContentSizeCategory` is never set. The text does grow with the setting (React Native re-renders at the new size, and the rows grow with it), but not the UIKit way, so XCUITest's `.dynamicType` audit flags the view once it holds text at accessibility sizes ("Dynamic Type font sizes are unsupported" on RCTUITextView; an empty field passes, its placeholder being a separate label). Measured with XCUITest's accessibility audit (`.dynamicType`) on iOS 26.2, 2026-11-10: no issue for an empty TextArea at L and AX-XXXL, one with 12 lines at AX-XXXL. A platform-owned text-input host with a UIFontMetrics-scaled font, which closes it, is planned (no date).
- **appearance** — The box is drawn from tokens (border, radius, surface fill, status colours) around the platform's text view, the same field box as TextInput; the system has no bordered multi-line field style to match.
- **sizing** — The view is `rows` body lines tall (the line height grown with the text size) and scrolls past them, as core's `rows`; it does not grow with its content.

iOS sources: `packages/react-native/src/TextArea/TextArea.tsx`, `packages/react-native/src/TextArea/TextArea.styles.ts`, `packages/react-native/src/Field/Field.styles.ts`

Android: unreviewed — no gap against Material 3 text field (multiline) is documented yet.

Android sources: `packages/react-native/src/TextArea/TextArea.tsx`

### TextInput

| Platform | Counterpart                                       | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UITextField (rounded-rect border style)           | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 text field (TextInputLayout, outlined) | default | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — The box is drawn from tokens (border, radius, surface fill, status colours) around the platform's text field; the system's bordered field style, focus look and tint are used only on the native path.
- **appearance** — The clear button is the library's icon button placed in the box; the system field's own clear button (shown while editing) is used only on the native path.
- **sizing** — A single-line field carries no paragraph line height on iOS because the system field puts all extra leading above the glyphs; the box height is the design system's size step, not the system field's intrinsic height.
- **dynamic-type** — On the drawn path (the default) the field takes its font the same React Native way as TextArea (a fixed point size times React Native's multiplier, no `adjustsFontForContentSizeCategory`): it grows by re-render, not the UIKit way. The native path (`presentation="native"`, the platform's UITextField) scales with UIKit. The `.dynamicType` audit ran on the multi-line view only (see TextArea); expect the same finding on the drawn path.

iOS sources: `packages/react-native/src/TextInput/TextInput.shared.tsx`, `packages/react-native/src/platform/presentation/controls.ts`, `packages/react-native/src/Field/Field.styles.ts`, `docs/architecture/upstream-gaps.md`, `docs/research/input-controls-audit-2026-11-06.md`

Android gaps:

- **appearance** — The label sits above the box and the status message below, in the design system's type; Material's floating label, outline cutout and supporting text are used only on the native path (and there, the label and status stay Astryx's).
- **appearance** — No Material state layers or clear-text end icon; the clear button is the library's icon button.

Android sources: `packages/react-native/src/TextInput/TextInput.shared.tsx`, `packages/react-native/src/platform/presentation/controls.ts`, `docs/architecture/upstream-gaps.md`

### TimeInput

| Platform | Counterpart                                 | Drawn   | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------------------------------- | ------- | -------- | --------------------- | ----------- |
| iOS      | UIDatePicker (time mode)                    | default | reviewed | behavioural           | iOS 26.2    |
| Android  | Material 3 time picker (MaterialTimePicker) | default | reviewed | visual                | Android 16  |

iOS gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx typed field shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **appearance** — The drawn surface is a typed field with the numbers keyboard; the system control is a compact time pill (or wheels in a sheet). The design system's touch time wheels are not built, so the drawn surface is always the typed field.
- **behaviour** — Seconds, and an increment the system cannot step by, keep the typed field; the system picker steps by its minute interval only.

iOS sources: `packages/react-native/src/TimeInput/TimeInput.tsx`, `docs/research/input-controls-audit-2026-11-06.md`, `docs/architecture/upstream-gaps.md`

Android gaps:

- **behaviour** — Drawn by default: the library's default presentation is adaptive-bottom-sheet (core's is adaptive-native), so the Astryx typed field shows unless a theme or the provider opts into the native control or `presentation` asks for it.
- **behaviour** — A field with min or max bounds, or an increment other than one minute, keeps the typed field: the Material time picker takes no bounds or step.
- **appearance** — The typed field is the design system's box; the Material picker is a dial dialog with a keyboard input mode.

Android sources: `packages/react-native/src/TimeInput/TimeInput.tsx`, `docs/architecture/upstream-gaps.md`

### Toast

| Platform | Counterpart         | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ------------------- | ------ | -------- | --------------------- | ----------- |
| Android  | Material 3 Snackbar | always | reviewed | behavioural           | Android 16  |

Android gaps:

- **appearance** — The card carries the theme, an action and a dismiss button; a snackbar has one action and an optional dismiss icon on the inverse surface.
- **layout** — Toasts take the layer's toast position (any edge; the default is the bottom end) and several may show at once; a snackbar is one at a time at the bottom centre.
- **behaviour** — Auto-hide pauses while a finger is on the card; a swipe toward the edge or sideways past the travel or flick threshold dismisses (the snackbar swipes sideways only).

Android sources: `packages/react-native/src/Toast/Toast.tsx`, `docs/architecture/upstream-gaps.md`, `docs/research/hig/audit.md`

iOS: no counterpart — iOS has no toast; the platform prefers in-place status and explicit dismissal. The library draws its toast on iOS too, which the interaction audit records as a deliberate deviation.

### ToggleButton

| Platform | Counterpart                                                                             | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | --------------------------------------------------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UIButton toggle (changesSelectionAsPrimaryAction; SwiftUI Toggle with the button style) | always | unreviewed | visual                | —           |
| Android  | Material 3 toggle icon button / toggle button                                           | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UIButton toggle (changesSelectionAsPrimaryAction; SwiftUI Toggle with the button style) is documented yet.

iOS sources: `packages/react-native/src/ToggleButton/ToggleButton.tsx`, `docs/swiftui-component-style-map/swiftui-component-style-map.json`

Android: unreviewed — no gap against Material 3 toggle icon button / toggle button is documented yet.

Android sources: `packages/react-native/src/ToggleButton/ToggleButton.tsx`

### ToggleButtonGroup (in ToggleButton)

| Platform | Counterpart                                          | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UISegmentedControl (single-select; no multiple mode) | always | reviewed   | visual                | iOS 26.2    |
| Android  | Material 3 segmented buttons (multi-select)          | always | unreviewed | visual                | —           |

iOS gaps:

- **behaviour** — The group offers single and multiple selection; the system segmented control is single-select only, so the multiple mode has no system form and both modes draw ToggleButtons in the shared group frame.
- **a11y** — Members are toggle buttons with a pressed state in a named group; the system control reads as one element with the selected segment's position.

iOS sources: `packages/react-native/src/ToggleButton/ToggleButtonGroup.tsx`

Android: unreviewed — no gap against Material 3 segmented buttons (multi-select) is documented yet.

Android sources: `packages/react-native/src/ToggleButton/ToggleButtonGroup.tsx`

### Token

| Platform | Counterpart           | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | --------------------- | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 input chip | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 input chip is documented yet.

Android sources: `packages/react-native/src/Token/Token.tsx`

iOS: no counterpart — iOS has no chip control; token fields are a search-field feature (see Tokenizer).

### Tokenizer

| Platform | Counterpart                              | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UISearchTextField tokens (UISearchToken) | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UISearchTextField tokens (UISearchToken) is documented yet.

iOS sources: `packages/react-native/src/Tokenizer/Tokenizer.tsx`

Android: no counterpart — Material 3 has no token field; input chips inside a text field are a pattern, not a component.

### Toolbar

| Platform | Counterpart                         | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UIToolbar                           | always | reviewed   | visual                | iOS 26.2    |
| Android  | Material 3 bottom app bar / toolbar | always | unreviewed | visual                | —           |

iOS gaps:

- **appearance** — A plain row of library controls in three aligned slots; the system toolbar carries only its own bar items on its own material. At large text sizes the slots wrap onto their own lines, which the system toolbar never does.

iOS sources: `packages/react-native/src/Toolbar/Toolbar.tsx`, `docs/architecture/upstream-gaps.md`

Android: unreviewed — no gap against Material 3 bottom app bar / toolbar is documented yet.

Android sources: `packages/react-native/src/Toolbar/Toolbar.tsx`

### Tooltip

| Platform | Counterpart              | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ------------------------ | ------ | ---------- | --------------------- | ----------- |
| Android  | Material 3 plain tooltip | always | unreviewed | visual                | —           |

Android: unreviewed — no gap against Material 3 plain tooltip is documented yet.

Android sources: `packages/react-native/src/Tooltip/Tooltip.tsx`

iOS: no counterpart — iOS has no tooltips on touch; UIToolTipInteraction is pointer-only on iPadOS. On touch the words are the accessibility hint.

### TopNav

| Platform | Counterpart            | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ---------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UINavigationBar        | always | unreviewed | visual                | —           |
| Android  | Material 3 top app bar | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UINavigationBar is documented yet.

iOS sources: `packages/react-native/src/TopNav/TopNav.tsx`

Android: unreviewed — no gap against Material 3 top app bar is documented yet.

Android sources: `packages/react-native/src/TopNav/TopNav.tsx`

### TopNavMenu (in TopNav)

| Platform | Counterpart                        | Drawn  | Status   | Re-check per OS major | Reviewed at |
| -------- | ---------------------------------- | ------ | -------- | --------------------- | ----------- |
| iOS      | UIMenu (pull-down from a bar item) | always | reviewed | visual                | iOS 26.2    |
| Android  | Material 3 Menu (dropdown)         | always | reviewed | visual                | Android 16  |

iOS gaps:

- **appearance** — DropdownMenu's drawn internals under a drawn trigger, never the system menu (the trigger is a navigation item, not a menu button with a host); on a compact window the menu is a bottom sheet.

iOS sources: `packages/react-native/src/TopNav/TopNavMenu.tsx`

Android gaps:

- **appearance** — DropdownMenu's drawn internals, or a bottom sheet on a compact window, instead of Material's elevated dropdown menu.

Android sources: `packages/react-native/src/TopNav/TopNavMenu.tsx`

### TreeList

| Platform | Counterpart                                     | Drawn  | Status     | Re-check per OS major | Reviewed at |
| -------- | ----------------------------------------------- | ------ | ---------- | --------------------- | ----------- |
| iOS      | UICollectionView outline (SwiftUI OutlineGroup) | always | unreviewed | visual                | —           |

iOS: unreviewed — no gap against UICollectionView outline (SwiftUI OutlineGroup) is documented yet.

iOS sources: `packages/react-native/src/TreeList/TreeList.tsx`, `docs/swiftui-component-style-map/swiftui-component-style-map.json`

Android: no counterpart — Material 3 has no tree or outline component.

## Without a counterpart

| Component                        | Platform | Reason                                                                                                                                                                                                                                                     |
| -------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Badge                            | Android  | An inline label; Material 3's Badge is the count dot on navigation items (see IconBadge) and its chips are inputs, filters and actions (see Chip and Token).                                                                                               |
| Badge                            | iOS      | An inline label chip; the system badge is the count dot on tab and bar items (see IconBadge).                                                                                                                                                              |
| BarButtonGroup                   | Android  | Material 3 top app bar actions are individual icon buttons; there is no grouped bar item with a shared background.                                                                                                                                         |
| BottomAccessory                  | Android  | Material 3 has no tab-bar accessory; the component draws a card above the navigation bar.                                                                                                                                                                  |
| ButtonGroup                      | iOS      | UISegmentedControl is a selector, not a group of actions; UIKit has no connected action group.                                                                                                                                                             |
| Card                             | iOS      | iOS has no card control; grouped content sits on the system's grouped backgrounds, which are a list style, not a component.                                                                                                                                |
| Carousel                         | iOS      | iOS has no carousel component; horizontal paging is the scroll view, which the component already uses.                                                                                                                                                     |
| ChatLayout (in Chat)             | Android  | Android has no keyboard-attached input bar control: an app pads its layout by the IME's insets (WindowInsetsAnimation), which the library's Android keyboard dock does on the UI thread; restingDockInset is not applied there (dockInset in both states). |
| CheckboxIndicator (in Indicator) | Android  | The picture only (box, check, indeterminate bar); the Material 3 Checkbox control is compared under CheckboxInput.                                                                                                                                         |
| CheckboxIndicator (in Indicator) | iOS      | iOS has no checkbox control; the indicator is the picture inside an owning control.                                                                                                                                                                        |
| CheckboxInput                    | iOS      | iOS has no checkbox control (SwiftUI's checkbox toggle style is macOS-only); a toggle row or a checkmark list is the iOS pattern.                                                                                                                          |
| Chip                             | iOS      | iOS has no chip control; filter and assist chips are a Material pattern.                                                                                                                                                                                   |
| ClickableCard                    | iOS      | iOS has no card control; grouped content sits on the system's grouped backgrounds.                                                                                                                                                                         |
| Collapsible                      | Android  | Material 3 has no disclosure component; an expandable list is a pattern built from list items.                                                                                                                                                             |
| Divider                          | iOS      | UIKit has no divider view (table separators belong to the table); SwiftUI's Divider is a plain hairline with nothing to accept.                                                                                                                            |
| DockedBar                        | Android  | Android has no persistent bar docked above the navigation bar; Material 3's pattern is drawn.                                                                                                                                                              |
| Drawer                           | iOS      | iOS has no side sheet or navigation drawer; a hamburger drawer is a Material pattern (the interaction audit keeps it for Android and web parity).                                                                                                          |
| EmptyState                       | Android  | Material 3 has no empty-state component.                                                                                                                                                                                                                   |
| FileInput                        | Android  | The OS has pickers (the Photo Picker, the open-document intent), used as they are; Material 3 has no file field.                                                                                                                                           |
| FileInput                        | iOS      | The OS has pickers (PHPicker, the document picker), which the component uses as they are through the platform's file picker; it has no file field control to compare the drawn trigger and list with.                                                      |
| LayoutPanel (in Layout)          | Android  | A region of the library's Layout; Material 3's list-detail pane is a scaffold for a whole screen, not a region inside one.                                                                                                                                 |
| LayoutPanel (in Layout)          | iOS      | A region of the library's Layout; UISplitViewController is a navigation container (SplitView is the library's list-detail frame), not a region inside a screen.                                                                                            |
| MobileNav                        | iOS      | iOS navigation is tab bars and sidebars; there is no system navigation drawer.                                                                                                                                                                             |
| NumberInput                      | Android  | The numeric keyboard is the native part; Material 3 has no number field or stepper.                                                                                                                                                                        |
| NumberInput                      | iOS      | The number keyboard is the native part; UIStepper is a separate plus/minus control, and the design system hides its steppers on touch screens.                                                                                                             |
| PageDots (in Pager)              | Android  | Android has no page control; Material 3 pagers and carousels carry no indicator component.                                                                                                                                                                 |
| Pager                            | Android  | The pager is the platform's horizontal scroll view with snapping; Compose's HorizontalPager is a container the component does not imitate.                                                                                                                 |
| Pager                            | iOS      | The pager is the system scroll view with paging (React Native's ScrollView is UIScrollView); UIPageViewController is a container the component does not imitate.                                                                                           |
| Pagination                       | Android  | Material 3 has no pagination component.                                                                                                                                                                                                                    |
| Popover                          | Android  | Material 3 has no popover; its anchored surfaces are menus and tooltips, and the compact presentation is a sheet.                                                                                                                                          |
| RadioList                        | iOS      | iOS has no radio button; single choice is a checkmark list or an inline picker.                                                                                                                                                                            |
| Section                          | Android  | A Material list section holds list items only; the component is a content section.                                                                                                                                                                         |
| Section                          | iOS      | A grouped table section (UITableView inset grouped) is a list row container with its own insets and cannot hold arbitrary content; the component is a content section.                                                                                     |
| SelectableCard                   | iOS      | iOS has no card control; a selectable card is a list-selection pattern on iOS.                                                                                                                                                                             |
| Stepper                          | Android  | Material 3 has no stepper or progress-steps component.                                                                                                                                                                                                     |
| Stepper                          | iOS      | A progress indicator through ordered steps; UIStepper is a plus/minus value control. The presentation seam lists the name with no host.                                                                                                                    |
| Thumbnail                        | Android  | No Material 3 attachment chip or thumbnail component.                                                                                                                                                                                                      |
| Thumbnail                        | iOS      | No system attachment chip or thumbnail control.                                                                                                                                                                                                            |
| Toast                            | iOS      | iOS has no toast; the platform prefers in-place status and explicit dismissal. The library draws its toast on iOS too, which the interaction audit records as a deliberate deviation.                                                                      |
| Token                            | iOS      | iOS has no chip control; token fields are a search-field feature (see Tokenizer).                                                                                                                                                                          |
| Tokenizer                        | Android  | Material 3 has no token field; input chips inside a text field are a pattern, not a component.                                                                                                                                                             |
| Tooltip                          | iOS      | iOS has no tooltips on touch; UIToolTipInteraction is pointer-only on iPadOS. On touch the words are the accessibility hint.                                                                                                                               |
| TreeList                         | Android  | Material 3 has no tree or outline component.                                                                                                                                                                                                               |
