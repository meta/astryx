# @astryxdesign/react-native

## Unreleased

- **On a phone, a date field's bottom-sheet calendar never covers its field.** When `DateInput` (and the date of
  `DateTimeInput`) opens its calendar in the bottom sheet and the sheet would cover the field, the screen's scroll view
  moves the field up so it sits above the sheet's top, by only as much as needed, and moves back when the sheet closes. A
  field the sheet leaves clear does not move the page. This works for `ScreenScroll` and for a scroll view given
  `useScreenScrollProps`, only for a field inside that scroll view, without animation under Reduce Motion, and not for a
  field inside a modal surface (a sheet or dialog over the page). No app change is needed.
- **Fixed: on a short page, the date sheet's reveal starts from where the page is and closes back to it.** The page's
  scroll position is read from the page's own content view when the sheet opens, not from the last scroll event. So on a
  screen that has not scrolled yet (iOS rests below its bars and large title) or after a scroll the page did not report,
  the field moves exactly as far as needed above the sheet, the page returns to the same place when the sheet closes, and
  opening it again from any position reveals the field. When iOS moves the scroll on its own as a large title collapses or
  expands, the field is put back where it belongs once the scroll settles. The whole field (its border included)
  also stays below the screen's header (taller at a large font size; where the header has collapsed with the scroll,
  below what is left of it); when the space between the header and the sheet is too small, its top sits just
  under the header. A `Popover` whose content fits neither side opens as a bottom sheet the same way: its trigger stays
  above the sheet, and the page returns to exactly where it was when the sheet closes, by any route.
- **The internal entry (`@astryxdesign/react-native/internal`) no longer exports `chromeScrollReveal`,
  `setChromeScrollReveal` and `ChromeScrollReveal`.** Nothing called them; a bottom sheet over the page uses
  `revealAboveOf`.
- **Removed: DateInput's native picker options. `DateInput` draws the Astryx picker on every platform.** Its
  `presentation` takes `'popover'`, `'bottom-sheet'` and `'adaptive-bottom-sheet'` (the default: the bottom-sheet
  calendar on touch, the popover once a mouse or trackpad is used on the field); `'native'` and `'adaptive-native'` are
  gone, and so are `nativePicker`, `pickerStyle` and `calendar` (its only effect on React Native was keeping a
  non-Gregorian calendar off the native picker; the drawn calendar shows Gregorian months). A theme's
  `native.presentation` and the provider's `nativePresentation` no longer change DateInput; a `nativePresentation` map
  or theme that names DateInput gets one development warning, and `'all'` stays quiet. Migration: drop
  `presentation="native"` or `presentation="adaptive-native"`, `nativePicker`, `pickerStyle` and `calendar` from each
  `DateInput`, and any `DateInput` entry from a `nativePresentation` map; keep `presentation="popover"` or
  `presentation="bottom-sheet"` where you force a surface. TypeScript reports each removed prop and value. `TimeInput`,
  `DateTimeInput`, `DateRangeInput` and the platform's date pickers are unchanged.
- **A theme's `pressed` rules apply to `Button`, `IconButton` and `ToggleButton`.** A component override rule with
  `when: {pressed: 'true'}` now draws while a finger is down, and no longer once the control stops taking presses
  (disabled, or busy without `isInterruptible`). `TopNavItem` no longer keeps drawing a `pressed: 'false'` rule during a
  press, and draws a `pressed: 'true'` rule's text color too. In development, a rule on a member its component never gives
  warns once.
- **Android: a pinned sticky header sits below the bars, where the content starts.** On a stack screen whose content lies
  under the status bar (edge to edge) or under a native bar (a large title, a transparent bar), a list's sticky header
  pinned that much too high, under the drawn header or the bar: its labels were clipped, and TalkBack ordered the screen
  heading after it. The pin line now counts the same bars the content's top padding clears, so the header pins where the
  content starts. iOS is unchanged. No app change is needed.
- **On a phone, a drawn popover that fits neither side of its trigger but fits the window opens as the bottom
  sheet.** On a compact window (narrower than 768 dp or lower than 500 dp), a `Popover` (a date input's calendar
  included) whose whole content fits neither above nor below its trigger, but fits the window, now presents that
  content in the bottom sheet that `presentation="adaptive"` uses there; content taller than the window stays a capped
  popover that scrolls. The screen's scroll view moves the trigger up by what the sheet takes, so the trigger stays in
  view above the sheet where the page can scroll that far; this works for `ScreenScroll` and for a scroll view given
  `useScreenScrollProps` (through the screen's chrome scroll source), only for a trigger that measures against that
  scroll view, and without animation under Reduce Motion. `RevealScroller.reveal` takes an optional third argument,
  the field's view: with it, the scroll view moves only when the field measures against it. Content in a modal surface
  (a drawn or native sheet, a dialog, an alert dialog, a command palette, a modal drawer, a lightbox, a full-screen
  modal route) no longer sees the page's reveal scroller or chrome scroll source, so nothing in it scrolls the page
  under it. Content that fits a side still opens as a popover there, and a wide window still slides the popover over
  the trigger.
- **On a phone, a date field's calendar popover never covers its field, as it opens or while it is open.** The calendar
  popover of `DateInput`, `DateTimeInput` and `DateRangeInput` is placed for its tallest month (six week rows at the
  current text size; two months side by side count once, stacked months each) from the start, so paging to a longer
  month no longer grows it over the field. When the room of an open date popover changes (a tab bar slides back, its
  content grows), it chooses again: a side that fits, else on a compact window the bottom sheet, which shows the same
  month and keeps the value; a wide window still slides it as before. Only the date fields switch while open, because
  they keep their content's state across the move; other popovers and menus keep their behavior while open, and choose
  the sheet only as they open. A `Popover` trigger that a returning bar now covers counts only its part above the bar,
  so the popover stays clear of the bar.
- **A list that comes back as a screen's scroll target is read where it is, at once.** When a screen hands its chrome
  scroll source to another list and back (a feed switch), the source started the scroll value at 0 for every list it
  took over. So a list that came back deep read as at its top: the screen's sticky headers sat at their content position,
  off screen, and the header and tab bar chrome read the top, until the list scrolled. The source now starts at the
  offset the list last reported (a FlatList, SectionList or VirtualizedList), or for another scroll view the offset it
  left at while the chrome read the value in JavaScript; a new list, or a list whose native scroll view was replaced and
  has not scrolled since, starts at its top. No app change is needed.
- **iOS 26: the tab bar shows again when a screen's scroll target moves to a list at its top.** A screen that hands
  its chrome scroll source to another list (a feed switch between two lists, or a list that re-mounts) brought its
  header back, but a minimized tab bar stayed minimized until the next scroll: the tabs host followed the new list only
  after a push or pop. It now follows the new list at once, and shows the whole bar when that list rests at its top; a
  scrolled list keeps the bar as it is. A first list that mounts after a push has settled, or a tab's first list, also
  shows a minimized bar in full when it rests at its top. On every iOS version the navigation bar's large title and
  scroll-edge appearance also follow the new list. Android is unchanged. No app change is needed.
- **A drawn popover shows its whole content wherever the room between the bars holds it.** On iOS and Android, an
  open `Popover` (a date input's calendar included) now re-chooses its side when its content or its room changes: it
  stays where its whole content fits, moves across the trigger when only the other side fits it (a tab bar that slides
  back), and when neither side holds it, takes the roomier side and slides over the trigger by the shortfall, whole. It
  scrolls only when its content is taller than the whole room between the bars (largest text, a small screen). On
  Android, a drawn large-title `AppHeader` keeps reporting its expanded height after it collapses, so the screen's
  insets do not jump; a layer host inside the screen now takes the collapsed rows' room, so a popover over a field low
  on the screen fits above it. Other top chrome the screen reports keeps the room. On iOS the header keeps its height,
  so its room is unchanged.
- **On Android, a drawn popover mid-screen takes the room a slid-away tab bar left.** The drawn `TabBar`'s
  hide-on-scroll (`minimize="onScrollDown"`) slides the bar away while the tab screens' insets keep its room, so the
  content does not jump; `useTabBarHeight()` kept the bar's height too, and an app that builds its layer chrome from it
  capped a date popover at the hidden bar's edge (four of a month's five week rows, a scroll indicator at rest). The bar
  now reports when it is wholly away, the drawn tabs view passes that to its screens, and `useTabBarHeight()` returns 0
  then; a layer host inside a screen takes that room too, while the screen's insets and inset chrome keep it. The room
  counts as free only while nothing drawn stays above it: with an accessory docked above the bar, bottom chrome the
  screen reports (a docked bar band) or an inner tab bar of its own, nothing changes. A popover already open re-fits
  when the bar settles. With the bar
  on screen, a popover that fits neither side opens on the roomier side and scrolls there, as before.
- **On Android, Space or Enter on a keyboard-focused `Switch` toggles it.** The drawn switch's track took keyboard focus
  but did not answer the keyboard's confirm keys: Space scrolled the page and Enter did nothing. The track is now
  `focusable`, so Space, Enter, numpad Enter and DPAD centre toggle it once each, as on the web and the system switch. A
  touch and a screen reader's activate toggle it as before. No app change is needed.
- **On iOS, a fast drag across the `Switch` thumb toggles it every time.** UIKit can begin a fast pan only after the
  finger has lifted; `DragSnapView` then counted no travel for the drag and the thumb settled back, so about one fast
  drag in seven did not toggle. The view now keeps the touch-down point past the lift, so such a drag lands where it was
  thrown, as when the pan begins first. Android is unaffected. No app change is needed.
- **On iOS, the native presentation of DateInput, TimeInput, DateTimeInput and DateRangeInput opens from the Astryx
  field.** The field looks like the other inputs (the bordered box with the glyph and the formatted value, one press
  target, no text input and no keyboard) and opens a real UIDatePicker in the native sheet with Cancel and Done: the
  inline calendar for a date or a date and time, the wheels for a time (`pickerStyle` still picks `inline` or
  `wheels`); a range opens the sheet with its Starts and Ends rows as before. The field shows `format`, the clear
  button, the spinner and the status as the drawn field does. Before, the field row showed UIDatePicker's compact pill
  (for a value with `pickerStyle="compact"`) or a pill drawn like it. Done commits, Cancel and a dismissal commit
  nothing, and focus returns to the field when the sheet closes (on Android too, after the Material dialog). Android's
  field and dialogs are otherwise unchanged; no prop changed.
- **On touch, DateInput's Astryx field and DateTimeInput's date open the calendar from a tap anywhere on the field,
  with no virtual keyboard.** The field is one press target (the calendar glyph and the date; role button, named for
  the field, the spoken date as its value, expanded while open, the same day and month adjust actions) that opens the
  bottom sheet, or with `presentation="popover"` a popover anchored to the whole field. Enter or Space on a hardware
  keyboard opens it too, and focus returns to the field when it closes and after Clear (what VoiceOver and TalkBack
  announce is not measured on a device). Typing a date stays
  for a mouse or trackpad (the field turns into the typed field at its first press there). Before, a tap on the date
  text or the blank part of the field focused a text input and raised the keyboard; only the glyph opened the
  calendar. Value handling, clear, min/max, disabled, loading and the native presentation are unchanged. The
  field's `InputHandle` (`focus`, `blur`, `isFocused`) acts on the typed field, as with the native picker: on touch
  there is no text input to focus.
- **The drawn date popover is compact and opens below its field** (DateInput, DateTimeInput and DateRangeInput with
  `presentation="popover"`, or a mouse or trackpad on the field). The calendar shows only the weeks of its month (four
  to six rows) instead of always six, so most months are one row shorter; the bottom sheet keeps six rows. With a
  mouse or trackpad (the typed field) the popover now anchors to the whole field in a layer too (it opened below the
  calendar glyph, over the field's text), and every date popover keeps the side it opened on while it is open: a month
  with one more week that does not fit there scrolls inside the popover instead of jumping to the other side of the
  field. Every Popover keeps its side the same way. Every drawn calendar's header row is as tall as its month arrows
  (they keep the touch target by their own hit slop, whose top part the popover keeps inside its scroll body; it was
  the touch-target height), and its weekday row no longer grows with the text size beyond what its words need (it was an
  empty band at the largest sizes). Day cells and the month arrows keep their touch targets.
- **The typed field's calendar glyph is centred on the text in the popover form** (it sat at the top of the field), as
  in the bottom-sheet form, and the popover DateRangeInput field keeps the row's width.
- **The drawn Switch's track colour fades between off and on when its value changes** (the theme's fast duration and
  standard easing, as core's track transition), natively; it never follows a finger moving the thumb, a rejected
  drag leaves it as it was, and under Reduce Motion it changes at once. The checked state still changes at once with the
  value. The system switch is unchanged.
- **The drawn Switch's thumb drag runs on the native drag-and-snap view** (no JavaScript per move): the thumb follows
  the finger and lands natively, by the same rule (at or past the midpoint, or a flick toward an end at 0.125 dp/ms) and
  on the theme's fast duration and standard easing, as a tap moves it. The drag now commits (`onChange` and the toggle
  haptic) when the thumb lands rather than at release; a tap or a row press during the landing waits for it and toggles
  from the drag's value. The disabled reason and accessibility are unchanged. Without the native view, or on a binary
  without its three features below, the drawn drag stays. `DragSnapView` gains three named contract features (the
  contract stays at revision 1; an older binary ignores them): `metrics.stepFlickVelocity` / `stepFlickMinTravel`
  (`AstryxDragSnap.step-flick`: a release that fast settles on the first detent beyond it in the fling's direction),
  `metrics.move` (`AstryxDragSnap.timed-move`: the view's own moves, and with `isSettle` its releases, on a timed
  cubic-bezier curve; a new rest index during such a move retargets it) and `metrics.nearestTie`
  (`AstryxDragSnap.nearest-tie`: a release exactly between two detents settles on the higher one). A one-axis view's
  frames are on its axis before any drag, and a finger held still for more than 40 ms before lifting carries no flick
  on either platform, the drawn drag's rule (iOS used the pan's last speed), so such a release lands by position. No
  app change is needed.
- **`DragSnapView` holds after a dismissal**: until the next drag or a `snapTo` / `placeAt` command, a prop change no
  longer puts the view back on its rest index (nor sends that frame), so a component's exit on the values the view
  drives runs to its end (named contract feature `AstryxDragSnap.dismiss-hold`; the contract stays at revision 1).
- **`DragSnapView`'s `onDismiss` carries the release `velocity`** (dp/ms along the locked axis, + down / + right), so
  a component's exit can continue at the finger's speed: iOS and Android send it (named contract feature
  `AstryxDragSnap.dismiss-velocity`; the contract stays at revision 1); a binary without it reads as 0. Toast's swipe on
  the native view now leaves the way it was thrown at that speed (a spring from the release velocity on the theme's
  `quick` spring, instead of a fixed-length slide from rest), and CommandPalette's phone sheet swipe runs on the native
  view too: the handle strip follows the finger and settles back on the UI thread (it jumped back before), and a
  dismissal carries the panel down at the finger's speed with the scrim fading alongside. The palette now calls
  `onOpenChange(false)` once the panel has left, not at the release. Without the native view (the platform layer turned
  off) both keep their drawn swipe unchanged. No app change is needed.
- **An open `Popover` or `DropdownMenu` follows its trigger when the screen or a library scroll view scrolls under
  it.** An anchored surface measured its trigger when it opened, and again only when its layout changed or a sheet
  around it settled. So a scroll with the surface open (a mouse wheel, a focus scroll) moved the trigger away and left
  the surface where it was, sometimes over its own trigger. A screen's scroll view that feeds its chrome scroll source
  (`ChromeScrollProvider`, every navigation screen's `ScreenScroll` or `useScreenScrollProps`) and the library's own
  scroll views (`ScrollableArea`, `Table`, `TabList`, `TopNav`, `Carousel`, `CodeBlock`, Markdown's scrolled blocks)
  now tell the anchored surfaces inside them when their scroll has come to rest, and the surface measures its trigger
  again and moves with it. The library's scroll views take a scroll handler for this only while such a surface is
  open. A scroll view an app renders itself that feeds no chrome scroll source sends no notice. No app change is
  needed.
- **An open `ContextMenu` on a `ChatMessageList` row follows its row when the list scrolls.** The drawn menu measured
  its area once, when it opened, so a scroll with the menu open (a mouse wheel, a focus scroll) moved the message away
  and left the menu where it was, over other messages. The list now tells anchored surfaces on its rows when a scroll
  has come to rest, and the menu measures its area again and moves with it, below it, or above it where there is no
  room below (a menu opened at a touch point moves by what the area moved). A popover or a dropdown menu anchored in a
  row follows the same way. No app change is needed.
- **Android: closing a key-opened `ContextMenu` gives the focus straight back to its control, so a chat thread stays
  where it was.** When the menu's focused row left the window (Escape, Back, Tab or a pick closing the menu, or a
  drilled-in level going up), Android first gave the keyboard focus to the window's first focusable view, and only
  then did the menu give it back to the control it opened from. In a ChatMessageList that first view is the first row
  the list renders, an older message: its focus scrolled the list, stopped it following its newest row, and showed
  the scroll-to-latest button for a moment. So each close moved the thread down further (by about 80, 230 and then
  360 px over three closes), and a Tab that closed the menu often landed on that passing button and then on the top
  of the thread instead of on the control after the message. That first pick is now blocked: the window
  holds no focus until the menu gives it back, to its control or to the row a sub-menu opened from. No app change is
  needed.
- **Android: a key-opened `ContextMenu` keeps the keyboard focus while it is open, and Tab closes it.** With a menu the
  Menu key or Shift+F10 opened, Up on its first row moved the keyboard focus to the screen under it while the menu
  stayed open. Up on the first row and Down on the last now move to the other end, as the web menu's arrow keys wrap,
  held keys included, also after the focus left the menu and came back. Left and Right no longer move the focus out of
  the open menu (they do not open or close a sub-menu level). Tab and Shift+Tab on a row close the whole menu, a drilled-in
  sub-menu included, and move the focus on from the control the menu opened from, as on the web: Tab to the control
  after it, Shift+Tab to the one before it. No app change is needed.
- **Scroll edge fades follow the offset on the UI thread: `DropdownMenu` rows, the capped `Popover` body and the
  `TopNav` item strip.** Each fade's opacity is derived natively from the scroll offset, so the fades render nothing and
  run no JavaScript while the content scrolls. The fades look as before at rest; near the end (or the start, for the
  strip's start fade) each now thins over its own size instead of popping off. Right to left, the strip's fades sit at
  the same edges as before on iOS and Android (checked on an iOS Simulator with React Native's default and C++
  Animated backends, and on an Android emulator). `BottomSheet` no
  longer sets state from its content's scroll events: with the native drag view the content's scroll view has no
  JavaScript scroll handler, and the drawn (test-only) drag sets its content-at-top flag when a scroll ends. No app change is needed.
- **`ChatMessageList`: a focus scroll that leaves an older row short of the end stops following, so a re-measure no
  longer hides that row.** A focus scroll that brought an older row into view near the end left the list counted at the
  latest (within its 24-point distance), so the list's next pin took the row back under the header, and the next focus
  change scrolled it out again: the thread moved when a message menu closed. With the focus on a row that is not the
  newest, only the very end is at the latest now, as a keyboard walk up the thread stops following, and the focus scroll
  just before the focus enters the list counts; a drag or fling with the focus on an older row rests at the latest only
  at the very end too. The scroll-to-latest button shows as soon as the focus enters an older row short of the end. With
  the list at the very end, it keeps following. Focus on the newest row still turns following on. No app change is
  needed.
- **`check:motion-render`**: motion values stay out of render. `check:source` now refuses, in library and platform
  components: an animated value read (`__getValue()`, `_value`) or any `addListener(` in render: a component or hook
  body (a Capitalized function, a `use…` hook, a class's `render()`, an unnamed default export), or a callback that
  runs during render (a `useMemo` / `useState` initializer, an array `.map`, an immediately invoked function) (on the
  native driver a value's JavaScript reading is stale until a listener is attached, and a subscription made in render
  leaks); a `new Animated.Value|ValueXY|Color` in render outside a lazy initializer (a ref guard, `??=` on a ref, a
  `useMemo` / `useState` initializer; or React Native's `useAnimatedValue`); and an animated value the same file makes
  (`new Animated.*`, `useAnimatedValue`, Animated math or `interpolate`, bound by `const` directly, through a
  `useMemo` / `useState` initializer or a lazily set ref) in a style key that React Native's native driver does not
  animate (width, height, margin, padding, position, flex, border widths, font metrics), in an inline style or a
  `const` style of the same file, on an `Animated.*` element or a component this file makes with
  `createAnimatedComponent`. Not seen: a value from props or from another module's hook, an animated component made in
  another module, a spread (`{...pos.getLayout()}`) or a style a call returns. The key list is React Native 0.88's,
  with a test that fails when it drifts. Each rule has its own allowlist
  (`scripts/motion-render-read|motion-render-create|motion-layout-slot-allowlist.json`, a reason per entry, stale
  entries fail); all three start empty. The 28 library sites that built a new `Animated.Value` on every render
  (`useRef(new Animated.Value(x)).current`) now use `useAnimatedValue`, with no change in behaviour.
- **Android: the drawn tab bar settles shown or away when a scroll comes to rest part-way.** With `minimize`, the bar
  (and a bottom accessory above it, such as a mini player) slides with the content's scroll. A scroll that is not a
  drag (the keyboard focus revealing a control, a programmatic scroll) moved it too and could stop with the bar half
  away, the accessory partly under the system navigation bar. Now, when the scroll comes to rest with the bar part-way
  (a scroll that is not a drag, or a drag let go mid-travel, after any momentum), and when the bar starts following a
  list that already rests part-way, the bar settles shown or away on the native driver: it follows the last movement,
  down hides and up shows, or the nearer end for a movement within the slop. A chrome scroll source's `scrollProps`
  and `boundsProps` now also carry the scroll view's touch, drag and momentum handlers (`onTouchStart`, `onTouchEnd`,
  `onTouchCancel`, `onScrollBeginDrag`, `onScrollEndDrag`, `onMomentumScrollBegin`, `onMomentumScrollEnd`), which tell
  when a finger holds the list: Android's scroll view can scroll a drag without a drag report, so a finger on the
  content counts too. While a finger drags a scroll view that passes them on, the bar follows it as before, but a
  finger held still for longer than a second settles the bar once (it follows the finger again as soon as the finger
  moves). A scroll view fed through `scrollViewRef` that does not spread them comes to rest on a 120 ms pause, so a
  finger held still that long mid-drag settles the bar under it. An app that passes its own handler of one of these
  names beside the spread props calls the source's handler from its own; a missing end report only delays each settle
  (to a second of stillness). iOS minimizes in steps and never stopped part-way. Apps that spread the source's props
  and pass no touch, drag or momentum handler of their own need no change. The touch, drag and momentum handlers take
  React Native's event, as ScrollView's do (`NativeSyntheticEvent<NativeScrollEvent>`, or `GestureResponderEvent` for
  the touch reports), so a scroll view's own handler calls the source's with its event
  (`scroll.onScrollEndDrag?.(event)`).
- **Android: Shift+Tab entering a stack screen's scroll view takes its last mounted view again.** Shift+Tab from a
  control after the scroll view (a tab bar, a floating button, or the wrap from the window's first control) took the
  last view on screen, so the views below the screen were left out of the Shift+Tab walk (a watch page's "Up next"
  list). It now takes the scroll view's last mounted view (the last on screen in a list that clips its rows, such as a
  FlatList on Android), which the focus reveal scrolls into sight (a scroll view with `scrollsChildToFocus={false}` does
  not scroll for focus, so there the view can stay off screen). Tab entering a scroll view still takes the first view on
  screen. No app change is needed.
- **ChatMessageList: a keyboard-focus walk back down the thread follows new messages again.** A walk up the thread with
  Tab or Shift+Tab stops the list following its newest row, as a drag away does. Walking back down, the focus scroll
  that brings the newest row into view can stop short of the list's end, so the list kept not following and a message
  sent next stayed below the screen. Keyboard focus landing on the newest row now turns following back on, wherever its
  scroll stops. While the focus stays there, a scroll with no drag keeps following on only while any of that row is on
  screen. No app change is needed.
- **Android: keyboard focus in a Modal's window stays in sight, a sheet at a partial stop included.** A drawn
  BottomSheet at a partial stop is a panel moved down in its Modal's window, so its body's frame runs below the
  window's edge, and React Native's scroll view scrolls a focused row into its own frame only: Tab moved onto rows below
  the screen's edge with nothing shown (seen on Android 15). The platform's focus reveal, which keeps a focused view
  clear of the system bars and of bars drawn over it, watched only the activity's window and windows with a stack or
  tabs host; it now also watches every React Native Modal's window as React Native reports it, so the sheet's body
  scrolls the focused row into the window's uncovered part. No app change is needed.
- **ChatMessageList: a keyboard-focus walk up the thread stays where the focus is.** The list follows its newest row
  only while the reader is at the latest messages, and only a drag (or its fling) moved that state. Tab and Shift+Tab
  through the rows scroll the focused row into view with no drag, so the list still followed the end: the next size
  report (the rows rendering above as the focus went up) pinned it back to the bottom, and the focused row was left off
  screen. While keyboard focus is on a view inside the list, the scroll the focus makes now moves "at the latest" as a
  drag does: a walk up the thread stops following, and focus back on the newest row follows again. The list's own
  scrolls to the end (following a new message, animated or not) still never change that state. With the focus outside
  the list (the composer focused), the list's own scrolls and the keyboard keep their rules. Android, in a stack
  screen's scroll views (where the library orders Tab by reading order): Tab entering such a scroll view from outside it
  takes its first view in sight (on screen and clear of a header or bar drawn over it), not a mounted row out of sight;
  with none in sight, the nearest one. Other scroll views keep Android's own order. No app change is needed.
- **Android: the Menu key and Shift+F10 open a `ContextMenu` from a hardware keyboard.** A keyboard-only user (no
  screen reader) could not open a context menu: it opened from a touch hold, from the screen reader's "Show menu"
  action and from the More button a screen reader adds, and no key opened it. Now, on the focused trigger, the Menu
  key or Shift+F10 opens the menu against the trigger, as the web's keyboard-opened menu does: the key runs the
  trigger's "Show menu" action. The popover menu's first row then takes the keyboard focus (a bottom-sheet menu opens
  in its own window, which this does not reach). Back closes the menu, and so does Escape in the generated shell's
  activity or a Modal's window, and the trigger, if it is still on screen, takes the focus back; focus that the person
  moved out of the open menu stays where they put it. It works in a window that holds a stack screen, on a focused
  element that carries the "Show menu" action (the ContextMenu's single child when it passes accessibility props to
  its native view: a React Native `Pressable`, `View` or `Text`, the library's `Pressable`, or an app component that
  does; an interactive `Item` or `ListItem`, a `ClickableCard` or a `SelectableCard` inside it; or an element using
  `useContextMenuAccessibilityActions`; a library `Button`, `IconButton`, `Link`, `Text`, `CheckboxListItem`,
  `RadioListItem`, `TableRow` or `SideNavItem` carries none), and only when no view handled the key (a text field
  keeps its own); a trigger in a window without a stack screen (a Dialog, or a Drawer or BottomSheet with its scrim)
  gets no key, nor does a ContextMenu whose several children carry no element with the action. Other keys, and a
  focused control with no context menu, are left alone. iOS is not built (no key opens the menu there). No app change
  is needed.
- **Android: a hardware keyboard's Escape on a stack screen in the activity's main window is the same press as
  Back.** Escape already went back one level inside a Modal's window, but on a stack screen in the app's main window it
  did nothing while Back went up a level. Now, in the generated shell's activity, an Escape that no view or the activity
  handles goes to the activity's back dispatcher once, on the key's release: an open menu or other back consumer closes
  first, a stack that can go back pops one screen, and the software keyboard, when it shows, hides first. A Modal,
  dialog or sheet still answers its own Escape. Escape never leaves the app: when nothing in the app takes back it stays
  unhandled, and when a `BackHandler` listener gets the press but none takes it, nothing happens. An activity subclass
  whose `onKeyDown` handles Escape before calling `super` keeps it, and an app's own React Native activity keeps Escape as
  before. No app change is needed.

- **Android 9 and later: read-only views are no keyboard focus stops.** React Native makes an `accessible` view
  keyboard-focusable on Android, so Tab, the arrow keys and a D-pad stopped on views that are only a picture, a status,
  words or a row with no action: a labelled Icon, an Image or Thumbnail with `alt` and no press, a labelled Vector,
  StatusDot and AvatarStatusDot, an AvatarGroup overflow with no press, a MetadataListItem with a words value, Kbd,
  Spinner, ProgressBar, FieldStatus, a Banner's message, a Citation or a crumb that is no link, a Carousel's page dots
  that are no control, a chat message's delivery status and a tool-call row, the CommandPalette's empty words and key
  hints, a Token that is no press target, a Toast's message, a Lightbox's picture, a static Item or List row, an
  inset-grouped List's header, a TreeList row that does not expand, a Step that is not pressable, a Table's named cells,
  rows with no press (stacked too), loading rows and empty line, a TextArea's character counter, a Calendar's week
  numbers, a FileInput's file name, a TopNav heading line with no link and a featured card's picture, a PowerSearch
  sheet row with no press, a Markdown task checkbox and image, and placeholder art and previews with a name. On Android
  9 (API 28) and later these views set `screenReaderFocusable` and `collapsable: false` instead of `accessible`, and
  keep their label, as a plain Avatar or a Badge does: they are not keyboard-focusable. Android 8.1 and older keep
  `accessible`, so there they stay keyboard stops. The CommandPalette's empty words keep their polite live region. A
  Thumbnail that is a press target stays a button. iOS is unchanged. No app change is needed.

- **Android: a List row parked off screen is no keyboard stop.** The List recycler parks the slots it does not need
  far above the content, hidden from assistive technology, and a parked slot keeps the row it last showed. Android's
  focus search ignores position and the accessibility tree, so a parked row's controls (a photo cell in a grid) stayed
  in the keyboard focus order. A parked slot is now inert (the platform's inert view): its row takes no keyboard focus
  and no touch, and it is hidden from assistive technology as before. A slot that shows a row again takes all three
  back. A key that leaves the list from a live row, the header or the footer (Shift+Tab or Up toward the top, Tab
  or Down toward the end) goes on to the control outside it, in a page scroll view too: React Native's scroll view
  offers a parked row in that search, and the list passes it over. No app change is needed.

- **iOS: a Pressable target answers its own assistive activation, outside touch-opening wrappers.** On React Native's
  new architecture, `accessibilityActivate` (VoiceOver's double-tap, Full Keyboard Access's Space) calls only a view's
  `onAccessibilityTap`; without one, UIKit taps the element's centre. Every press target built on the library's
  Pressable (Button, IconButton, ToggleButton, a DropdownMenu or MoreMenu trigger and the rest) now answers
  `accessibilityActivate` with its own press instead of that tap at its centre, except inside a wrapper that opens from
  its child's touches (a Popover's trigger, a HoverCard or Tooltip with `touchTrigger="tap"`), where UIKit's tap stays
  so the wrapper still opens. A disabled target runs nothing, and a target that names its own activation keeps it. The
  activation has no touch position: Carousel's page dots step forward one page (as their increment action does), and
  MobileNavToggle opens the drawer from its own side. An app's own `onPress` or `onClick` on such a target gets an event
  with no position then. Not covered: a link inside text (Markdown's inline links), which keeps UIKit's tap. Android is
  unchanged: TalkBack's double-tap goes through the press. An app's own Pressable whose `onPress` reads the press
  position sets its own `onAccessibilityTap`, as the page dots and MobileNavToggle do.

- **Android: in a stack screen's scroll view, Tab and Shift+Tab follow reading order.** React Native mounts the children
  of a view that only draws a background (a list item's root with a fill) beside that view, so the background view spans
  the whole item, and the window's Tab order took the item's controls by their start edge alone. With React Native's
  scroll view rule for Tab (when the next focus lies outside the scroll view, the topmost view below the focused one or
  to its end side), Tab could cycle inside one list item and never leave it: in a feed post it went photo, Like, author,
  Comment, Share, More options and back to the photo. In a stack screen, Tab and Shift+Tab now take a scroll view's
  focusable views in reading order (rows from the top, each row from its start edge), a carousel's cards one by one,
  then the first view of the next clipped row, then the next view after the scroll view; Tab into the list from outside
  it (a control above it, an app bar) takes its first view in reading order, and Shift+Tab into it from below takes its
  last mounted view (the last on screen in a list that clips its rows). Rows read from the scroll view's own start edge,
  so an app forced to right-to-left reads them from the right. A held Tab moves one stop per repeat. An app's own order
  (`nextFocusForward`) is kept. Scroll views outside a stack screen (a tab without a stack, a dialog or other modal
  window), other keys, touch and screen readers are unchanged. No app change is needed.

- **Android: a tab bar hidden by scroll is no keyboard stop.** With `minimize="onScrollDown"` (drawn tabs) or
  `tabBarMinimizeBehavior: 'onScrollDown'` (the system tabs host), the bar slides below the screen as the content
  scrolls down, and Android's focus search ignores the slide, so Tab and the arrow keys stopped on tab items nobody could
  see (the last stops of a long screen). While the bar is wholly away, it and its bottom accessory now leave keyboard
  focus and the accessibility tree, and a focus inside moves out; as it slides back, both return. The drawn bar's
  floating action button, whose lane the slide leaves on screen, keeps its touch and focus; under Reduce Motion, where
  the bar fades instead, it leaves with the bar. A drawn bar hidden with `isVisible={false}` leaves keyboard focus too,
  its floating action button included. No app change is needed.

- **Android: Chat's scroll-to-latest button is no keyboard stop while it is faded out.** At the end of a transcript the
  button stays mounted for its fade, hidden from touch and screen readers, but Tab, a D-pad or switch access could still
  land on it. It now sits in the platform's inert view while hidden, as an unselected drawn tab does, and comes back
  when shown. iOS is unchanged (the hidden button already takes no keyboard focus there). No app change is needed.

- **Android, in activity and navigator windows: Tab no longer stops under the system bars or a bar drawn over a library
  scroll view, or off screen in a snapping carousel.** In an activity's window or a window with an Astryx stack or tabs
  host, a focus change out of touch mode (Tab, the arrow keys, a D-pad, switch access) now scrolls every scroll view
  around the focused view, innermost first, until the view is clear of the system bars, the soft keyboard and a bar
  drawn over the scroll view. Surfaces in their own modal window (Dialog, AlertDialog, BottomSheet, Lightbox, a modal
  Drawer and other React Native Modals without a stack or tabs host), rows under a sticky header and a tab bar that
  hides while its screen scrolls are unchanged.
  - A carousel that snaps (`hasSnap` and other `snapToInterval`/`snapToOffsets` rows, which React Native's ScrollView
    turns into paging on Android) never scrolled for focus, so Tab walked onto cards off screen. It now scrolls the
    card into view; its offset is then where the card shows, not a snap point, until the next drag.
  - A screen's scroll view lies under the system bars in an edge-to-edge window and under a header, tab bar or docked
    bar drawn over it, and React Native scrolls a focused row only into the scroll view's frame, so Tab could stop on a
    row under the navigation bar or the tab bar. What covers the scroll view now counts: the window's system bar,
    display cutout and soft keyboard insets, and a view drawn over it (by drawing order or a higher elevation) that
    draws something, spans at least half its width and less than half its height, and lies across the focused view's
    columns (a small floating button does not count).
  - React Native's `scrollsChildToFocus={false}` still turns it off for a scroll view, and a scroll stops at the
    content's end. Touch focus (a tapped text field) is unchanged. No app change is needed.
- **Android 9 and later: hidden words are no longer invisible keyboard stops.** `VisuallyHidden` (a Carousel's region
  name, a group's name) and a Popover's or HoverCard's hidden name were `accessible`, and React Native makes an
  `accessible` view keyboard-focusable on Android, so Tab and the arrow keys stopped on them with nothing to see (a
  2 × 2 "Carousel" stop between a carousel's cards). On Android 9 (API 28) and later these views now set
  `screenReaderFocusable` and `collapsable: false` instead of `accessible`, as a plain Avatar or Badge does: they are
  not keyboard-focusable. Android 8.1 and older keep `accessible`, so there they stay keyboard stops. iOS is unchanged.
  Undrawn close buttons (Popover, BottomSheet) are unchanged.

- **Android: a tab navigator's bar hides while an on-screen keyboard is docked.** Under edge-to-edge (enforced from
  Android 15; React Native 0.88 turns it on by default), `adjustResize` no longer shrinks the window for the keyboard,
  so the tab bar stayed at the window's bottom under the keyboard, which drew over it and took the taps meant for it.
  While a docked on-screen keyboard is up, the bar and a docked bottom accessory now hide (drawn tabs and the system
  tabs host's bar alike; they are GONE / `display: 'none'`, so they leave touch, the accessibility tree and keyboard
  focus), and the tab screens' bottom inset drops them, as on iOS, where the keyboard covers the bar. On Android 11
  and later, with the platform's keyboard dock (the system tabs host always), the bar goes when the keyboard's show
  animation ends and comes back when its hide starts, so the keyboard covers it through both; on older versions the
  system tabs host changes it when the keyboard's insets change; drawn tabs in a binary without the dock follow React
  Native's keyboard events instead (the bar goes as the show starts and comes back after the keyboard has gone). A
  hardware keyboard with no on-screen keyboard, or a floating keyboard, keeps the bar. Surfaces that already ride the
  keyboard (KeyboardAccessoryView, a drawn sheet's lift) keep their place above it. While drawn tabs are mounted, the
  shared keyboard frame hears the keyboard's hide as its animation starts (it did so already whenever a
  KeyboardAccessoryView was mounted). The rail on wide windows stays. No app change is needed.

- **Android 9 and later: a plain Avatar or a Badge that is not a press target is no keyboard focus stop.** React
  Native makes an `accessible` view keyboard-focusable on Android, so a named Avatar without `onClick`, `href` or a
  tooltip, a label Badge and an anchored Badge that is not a button each took a Tab, arrow key and D-pad stop of its
  own: an Item row with an Avatar at its start took two stops, a duration Badge on a thumbnail took one, and in a
  scroll view whose last stop was such an element at the start edge, Tab went back to a control higher up instead of
  leaving the list (to a tab bar below it). On Android 9 (API 28) and later these views now set `screenReaderFocusable`
  and `collapsable: false` instead of `accessible`: they are not keyboard-focusable, and their text stays inside them.
  Android 8.1 and older keep `accessible`, so there they stay keyboard stops. iOS is unchanged. No app change is
  needed.
- **Android: a hardware keyboard's Escape in a Modal is the same press as Back.** Android's Dialog cancels a
  cancelable dialog as the Escape key goes down, and a React Native Modal's dialog let that key through, so Escape
  removed the whole Modal window without `onRequestClose`: a menu open in a full-screen modal route closed together with
  the route's window (the route stayed presented in JavaScript), and a dialog, sheet or palette in a Modal went away
  without its owner hearing it. Escape is now the same press as Back there, answered once on its release: a stack in the
  Modal that can go back pops, otherwise `onRequestClose` lets the topmost layer close, and the window stays up until its
  owner closes it. While the software keyboard shows in the Modal, Escape first hides it, as Back does. No app change
  is needed.
- **Android: a screen in a stack nested in another stack's new screen takes its initial focus from its own top.** Out
  of touch mode, when a stack's new screen holds another stack whose own new screen is still settling (an app opened
  inside another app), the outer screen could settle first and focus whatever of the inner screen was ready at that
  moment: a lower control, before the top one was laid out. A keyboard user's first focus then landed below the top
  (on a cold open of an embedded app at the default text size, in about one open in five). While a nested stack's new
  screen is still settling, the outer screen now waits, and the nested stack gives the focus from its screen's top when
  its change settles. If that screen settles with no control to focus (empty, read-only, a failed load), the outer
  screen gives its own initial focus, as before. No app change is needed.
- **Drawn tabs on Android: leaving a tab by keyboard closes the soft keyboard a text field there left up.** A keyboard
  user leaves a tab by moving the focus from the text field to the tab bar, or to a button in the tab that switches
  tabs, and pressing Enter, so the field has already lost the focus when the tab turns inert, and its soft keyboard
  stayed up over the next tab. When a tab turns inert while no text field holds the focus and the last text field that
  held it is inside that tab, the soft keyboard now closes. A text field outside the tab keeps its keyboard, and
  leaving by touch while the field still holds the focus is unchanged; a tap on another tab after Tab moved the focus
  off the field now closes the keyboard too. No app change is needed.
- **iOS: under a stack or tabs host, a scroll view whose offset a later commit puts back reports its drawn offset
  again.** On a surface with an Astryx stack or tabs host, UIKit can move a list's offset when the list reaches the
  window under a navigation bar (the automatic top inset), and the scroll view reports the new offset to the shadow
  tree. In React Native 0.88 a JavaScript commit that started before that report landed could still mount the older
  offset a moment later: it lays the list out from the older state and keeps that state when it retries. Until the
  person scrolled, `measure` and `measureInWindow` inside the list then read the bar's height off. When a mount
  transaction updates a scroll view to a state that is not newer than the one it replaces, or to a state that keeps the
  replaced state's offset, and the offset UIKit draws differs from that state's, the scroll view now reports its drawn
  offset again once that transaction ends: one state update, and one `onScroll` with the true offset when its
  `scrollEventThrottle` allows it. Updates that move the offset to a newer state are left to React Native. A surface
  with no stack or tabs host is not checked, and inside an app extension a mount is checked only while a stack or tabs
  host of its surface is in a window. No app change is needed.
- **Android: a repeated `assertive` announcement changes its live region again.** On Android, an `assertive`
  announcement of the same words as the last one now changes the window's live region again (it used to keep the old
  words, so nothing changed), and the region empties 2 s after the last message. Each window's region has two slots
  with an empty label when idle; an announcement writes its words into the slot the previous one emptied. Limits: the
  same words sent twice within one frame are joined into one change, and a change that comes about a second after the
  last one is still made, whatever speech is already queued. Polite announcements and iOS are unchanged. No app
  change is needed.
- **Drawn tabs (`render="drawn"`): keyboard focus no longer reaches an unselected tab.** The drawn tabs view keeps a
  visited tab mounted and laid out when another tab is selected, so the tab keeps its state, and draws it transparent,
  out of touch and out of the accessibility tree. On Android, keyboard focus (Tab, the arrow keys, a D-pad, switch
  access) moves by position over every focusable view in the window, so Tab from a control near the top of the
  selected tab could land on a control of the hidden tab, and no visible control showed the focus. An unselected tab
  is now inert, as the web hides an inactive tab panel: no touch, no screen reader and no keyboard focus. Selecting
  it restores all three. TalkBack and VoiceOver already skipped it and still do. On Android a control focused in the
  tab being left now loses the focus when another tab is selected. In touch mode (a tap or TalkBack) a text field
  there blurs (its `onBlur` runs), its soft keyboard closes and no other field takes the focus; after a hardware key
  press the window focuses its first focusable view outside the tab. A new Android native view,
  `AstryxInertView` (prop `inert`), blocks keyboard focus for its subtree while `inert`. iOS does not register it, and
  a binary without it renders a plain View with the touch and accessibility props, as before. No app change is
  needed.
- **Android: an `assertive` announcement interrupts TalkBack.** `announce(message, 'assertive')` from `useAnnounce()`,
  `useAnnounceOnChange(message, {priority: 'assertive'})` and the components that announce assertively (an error
  `Toast`, a `FieldStatus` error) now change an assertive live region that each window keeps on Android.
  TalkBack stops its current speech and reads the words at once, as the web's assertive live region does. React
  Native's Android announcement drops the queue option, so an assertive message waited behind TalkBack's current
  speech, such as the readout of a newly focused element. The window on top takes the words: each window has one
  region (the app's root `LayerProvider`, a modal route or sheet, a `Dialog` or modal `Drawer`, an open `Lightbox` or
  `AppShell` mobile drawer), and a `LayerProvider` nested in a page has none. Messages of one frame are joined, the same
  words again are spoken again, and the region is emptied two seconds after the last message. Without a mounted
  `LayerProvider` (`AstryxAppRoot` mounts one), an assertive message still waits like a polite one. Polite
  announcements and iOS are unchanged. Android gives an app no signal when TalkBack has finished speaking, so there is
  no Android counterpart of iOS's `announcementFinished` event. No app change is needed.
- **Android: a screen a stack brings on top while a keyboard, D-pad or switch access is in use opens at its top.** Out of
  touch mode the window gave its focus to the first view that turned focusable while a new screen was still mounting,
  often a row far down a long list, and the list scrolled to it, so the screen opened scrolled (a feed at a large text
  size opened with its bars hidden). A screen a stack pushes, replaces or shows first now holds those offers until it has
  its initial focus from its top: when its change settles, it focuses its control nearest its top that is wholly in view
  (never a text field); while it shows no such control yet (content that loads, moves or fades in later), no control in
  it takes focus and it stays at its top until one is in view, which then takes the focus. A focus anywhere else in the
  window stays where it is: an autofocus, a nested stack's own new screen, or a control beside the stack the person
  moved to. Touch input is unchanged, and so is a pop: the revealed screen gets the focus the platform gives it (its
  first control, not the one that pushed). No app change is needed.
- **Android: `TopNav`'s edge fades no longer log a warning.** The fades, and the placeholder art in the components'
  examples, now give each gradient stop its position, at the place CSS gives a stop that states none (evenly spaced
  from 0% to 100%). React Native passes a stop without a position to Android as a null length, which Android rejected
  with an "Unsupported type for radius property: Null" warning for each stop each time it applied the gradient to a
  view (a fade appears when its strip first shows hidden items, and again each time it returns as the strip scrolls).
  The gradients draw as before. The gradient helpers that the `create` templates copy into a new app are not part of
  this change. No app change is needed.
- **Android: the app shell's activity no longer reports a soft exception on some cold starts.** `AstryxReactActivity`
  (the generated `MainActivity`'s base) passes a window focus change on to React Native only once the React context
  exists. When the window gained focus before the React instance had loaded, React Native's host reported "Tried to
  access onWindowFocusChange while context is not ready" and dropped the change. That is a race at a cold start of a
  Debug build that loads its bundle from Metro (about one first launch in three on an Android 16 emulator); Release
  builds showed no such report. Nothing in the app hears a focus change before that context exists (`AppState`
  registers for them with it), so the early change is still dropped, now without the report; later changes reach
  `AppState`'s `focus` and `blur` events as before. No app change is needed.
- **Contributor tooling: a component doc's web-text review is keyed to the code it cites.** Each review in
  `scripts/component-docs-web-text-reviewed.json` digests its sentence, the text of its `where` lines and the whole
  top-level declaration they sit in (or the whole file outside any), instead of the component's whole source. A review
  never stays current when the code it cites changes (spacing and trailing commas aside): it goes stale, and the docs
  test, which checks every review, fails until it is read again. It also goes stale when anything else in that
  declaration changes, or when lines are added or removed above the cited lines (its `where` moved). An edit to
  another declaration (including a comment on the same line after it) that leaves the cited lines where they are keeps
  it current. `node scripts/component-docs.mjs --update-reviewed-digests` gives each stale review a new `where` when
  exactly one other place in the file gives its digest (the same lines at the same offset in the same declaration), or
  else a new digest at the old `where`, and lists each one to read again, checking that `where` still names the cited
  code. When a review's file is gone or its lines are past the end, it lists the review, writes nothing and exits 1. A
  review stays current when an identical copy of its cited lines, at the same offset in an identical declaration,
  slides into its `where`: the cited text is unchanged. The existing 337 reviews were re-stamped with no sentence or
  verdict change. No app change is needed.

- **A menu, popover or tooltip in a `LayerProvider` draws in the theme of the place it opens from.** The surface's
  panel and its contents now both use the theme at its trigger, as core's layers do: a `MediaTheme`, a nested `Theme`,
  a component's token scope (such as a `Card` variant's), a stack screen's `appearance` and a size scope. This covers
  `DropdownMenu`, `MoreMenu`, `ContextMenu` and their sub-menus, the menus built on them (`TabList`'s overflow menu,
  `TopNav`'s menus, a drawn `AppHeader`'s menus), `Popover`, `HoverCard`, `Tooltip`, the `Selector` and `Tokenizer`
  lists and `TopNavMegaMenu`. The drawn menus and `HoverCard` took their panel's colours from the trigger's theme but
  drew their contents in the `LayerProvider`'s theme: under `<MediaTheme mode="dark">` in a light app, their labels
  were near-black on a dark panel (about 1.0:1 to 1.8:1). The other surfaces drew wholly in the `LayerProvider`'s theme
  and now follow the trigger's theme too. This entry does not change toasts, `Drawer` and `BottomSheet`. No app change
  is needed.

- **A release build is about 140 KB smaller.** The generated themes' component reports (`componentReport`: the upstream
  rules a theme declares that React Native cannot draw, takes from literal colours, restates or approximates) restate
  the same long upstream selectors in many entries; each generated theme module now writes every string its report
  repeats once, as a report constant, instead of once per entry (a first app with `AstryxAppRoot` and one `Button`, iOS,
  minified: about 140 KB less). The tokens and component rules stay written out, so the same strings still appear where
  they use them (41 strings in 576 places across the seven themes) and a module can carry such a string more than once.
  The themes hold the same values. Development's unknown-prop reports now run only inside `if (__DEV__)` at every call
  site, so a release build carries none of those calls (a further 2.4 KB). No app change is needed.

- **A toast in a `LayerProvider`'s region stays within the screen's width at large text sizes.** In the region, a card's
  words keep a minimum width that grows with the text size. Above about 2.7 times the default size that minimum was
  wider than the card, so the words ran past the screen's edge (at iOS's largest size, about 55 pt past a 402 pt
  screen). In the region, the words' minimum width now never exceeds the card's inner width. When the text size makes
  the words' minimum width and the card's padding wider than the region's usual maximum (six `space.s12` steps, 288 dp),
  the region takes the full width between its `space.s4` gutters in every position. The words wrap inside the card. A
  region narrower than the words' minimum width and the card's padding now also wraps the words inside the card, at any
  text size. Elsewhere nothing changes, and a `Toast` rendered outside a `LayerProvider` keeps its earlier layout. This
  bounds the card's width only: a card tall enough (many wrapped lines at the largest text sizes) can still run past the
  region's far edge. No app change is needed.
- **iOS: the native search field keeps its fill through quick theme switches.** After a switch from a theme that
  sends the field a fill to one that does not (or to iOS Default), the field could draw no capsule at all until a
  relaunch. The field's fill now follows the current theme alone: the theme's fill, else UIKit's own system fill. It is
  written again when the theme's colours or the interface style change and when the screen lays out or appears. No app
  change is needed.

- **A prop or option an entry point does not take is a development error.** Passing a name that is not in the
  entry's types (a typo, or a name the package does not take) was silently ignored where the value is untyped (a
  cast, a spread, JavaScript). A development build now reports each such name once per entry with `console.error`,
  naming the entry and the name, checked against the names the entry's types take (`reportUnknownProps` in
  `platform/src/warnings.ts`, the platform's development-warning seam: `/testing`'s `recordedWarnings()` and
  `resetWarnings()` see it). A component entry also takes React's `key` and `ref`, the inspector's tag, and the
  `accessibilityActions` and `onAccessibilityAction` a ContextMenu hands the child it wraps, so those names are not
  reported there. The components, hooks and imperative calls in `scripts/known-props.json` check their
  props or options, also where a native view or module is absent; `scripts/generate-known-props.mjs` writes their
  names to `platform/src/knownProps.generated.ts` from the types (`--check` in `check:generated`). The table loads
  only in development, so a release bundle carries neither it nor the check. `FileInput` gives the file picker its
  `accept` rules. `Popover`'s sheet form asks for `closeButton: 'hidden'` (it draws the same sheet).
- **The tab bottom accessory grows to fit larger text, and the system accessory says when content does not fit.**
  On drawn tabs and in `BottomAccessory`, the accessory's surface (iOS's glass capsule, Android's card) is now at least
  its usual height (48 pt above the bar, 44 pt beside a minimized bar, 56 dp on Android) instead of exactly that height.
  Content that needs more room, such as a status bar at the largest text sizes, makes the surface taller, and the tab
  bar and the screens' bottom insets make room for it, so its words are no longer cut off. A taller iOS capsule keeps
  the usual capsule's corner radius. At the default text size nothing changes. iOS's system tab accessory
  (`render="system"`) keeps the height iOS gives it (48 pt at every text size; Android's system host gives 48 dp), so
  `useDockedBar` takes a new `onOverflowChange(isOverflowing)` option: it is called with `true` when the bar's content
  is taller than that accessory and with `false` once it fits again, so an app can show the content another way. No
  app change is needed.

- **Android: the tab bottom accessory's card sits the theme's `s4` space from the screen edges.** On drawn tabs the
  card above the tab bar now keeps the theme's `s4` space (16 dp in most themes; 24 dp in Matcha and Y2K) from each
  side of the screen, the same edge as the bar's floating action button and iOS's accessory line, instead of the
  theme's `s3` space (12 dp in most themes). The card is narrower by twice the difference. No app change is needed.

- **iOS: a reused scroll view that an update inserts on a surface with an Astryx stack or tabs host measures where it
  is drawn.** When React Native reuses a scroll view that was removed while its screen was still on screen (under a
  navigation bar with automatic insets), the scroll position it draws could stay unknown to React Native until the
  person scrolled, so `measure` and `measureInWindow` placed everything in the list off by that distance (for example a
  floating button stepping aside onto the wrong control). When an update ends, the stack and tabs hosts now tell React
  Native the real position of each scroll view the update inserted on their surface: one in a window, and one in a
  stack or tab screen that no window holds yet (the first screen of a stack that mounts inside a full-screen route,
  which its stack puts on screen at its next layout; a route still waiting to be presented; a tab that is not selected;
  a screen under the top one). In an app, the host that handles the update looks in every window, also when it is in
  no window itself (behind a full-screen presentation), so a reused scroll view on screen in a full-screen route or
  `Modal` with no stack or tabs host of its own is covered too. Such a reused scroll view may get one `onScroll` with
  its true offset (when its `scrollEventThrottle` allows); one whose position React Native already knows gets none.
  Limits, until React Native fixes this itself: a scroll view that is in no window and in no stack or tab screen when
  it is inserted (for example inside a full-screen `Modal` that holds no stack or tabs host and is still waiting to be
  presented) is not checked; inside an app extension, an update is checked only when a stack or tabs host of its
  surface is in a window; and a React Native `ScrollView` on a surface with no Astryx stack or tabs host stays
  affected. No app change is needed.

- **iOS: the native search field keeps a visible fill in every theme.** The native header search field takes the
  theme's muted background as its fill only where it shows on the page (its lightness step from the page reaches the drawn
  search field's edge floor); elsewhere UIKit's own field fill stays. Before, a theme whose muted background is its page
  colour (Neutral, Matcha) drew no capsule at all, only the magnifier and placeholder. The placeholder stays at 4.5:1 on
  the field's fill in every published theme. No app change is needed.

- **A docked bar on drawn tabs fills its accessory surface.** On drawn tabs (iOS's glass capsule and Android's card),
  the bar a tab gets from `useDockedBar` now takes the accessory surface's full width. Before, the surface sized the
  bar to its content, so anything in it laid out with `flex: 1` (a title over a progress line, say) got no width at
  all: the surface drew empty and its text was missing for screen readers too. iOS's system tab accessory, the
  floating `DockedBarBand` and other accessory content keep their layout. An app that set a width on its bar content
  to work around this can drop it.

- **iOS: the native bars, the native header search field and the native text fields follow the theme's chrome
  appearance.** A stack screen's own `appearance` reaches the native screen as the theme's chrome appearance (dark when
  the page fill is dark), as the stack and tabs hosts' `colorScheme` already does, so a dark-page theme in light
  appearance gets dark navigation and tab bars and search field instead of UIKit's light ones over its dark page. The
  native text field (`TextInput`), the native search field of `SearchInput` and the native date pickers are told the
  same chrome appearance. The native header search field takes the theme's colours: primary text, secondary text for
  the placeholder and magnifier, the accent as tint and the muted background as its fill; a theme that asks for the
  system's own field fill keeps UIKit's colours. Android is unchanged. No app change is needed.

- **IconButton and Button take `aria-expanded` and `aria-haspopup`.** `aria-expanded?: boolean` sets
  `accessibilityState.expanded`; with `aria-expanded={false}` the button also says "collapsed" on iOS.
  `aria-haspopup?: 'menu' | 'dialog'`: `'menu'` gives the hint "Menu", after the button's own hint (IconButton `hint`
  or `accessibilityHint`, Button `accessibilityHint`) and before a tooltip's words; `'dialog'` gives no menu word. A
  Button with either prop draws the Astryx button even with `presentation="native"`. DropdownMenu's `renderTrigger`
  hands `{onClick, 'aria-haspopup', 'aria-expanded', isDisabled}`, with `'aria-haspopup'` `'dialog'` for a bottom
  sheet or a drawn menu whose header or footer renders something and `'menu'` otherwise; spread them onto the control:
  `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}`. It no longer hands
  `isExpanded` or `accessibilityState`; read `aria-expanded` instead. Outside an AppHeader, an IconButton or Button
  trigger says the state when it spreads the handed props or sets `aria-expanded` itself, and MoreMenu's and
  DropdownMenu's own trigger set the expanded state; their hint is their own hint when they have one, else, when they
  have a `tooltip` different from their label, the tooltip's words, else "Menu", or no hint for a menu that opens as a
  dialog; with the menu closed, that trigger also says "collapsed" on iOS. Inside an AppHeader, the header decides how
  a trigger is drawn and what it says; this entry does not cover that. The create templates' menu triggers do not pass
  the state yet.

- **Breaking: linking capabilities changes no build setting.** `astryx_capabilities` in the Podfile (which the config
  plugin and the shell write) adds the listed capabilities' native code and nothing else:
  - The package no longer compiles JavaScript ahead of time with Static Hermes or replaces React Native's Release
    Hermes engine: the generated iOS bundle phase is React Native's own, the Podfile helper sets up no compiler or
    engine, and `platform/scripts/hermes/` is gone (`astryx.executables` lists three files). Release builds bundle
    and run exactly as React Native (or Expo) does. An app with its own ahead-of-time step adds it to its own project;
    the scene delegate runs an app's native code on the new runtime before React Native loads the bundle
    (`+[AstryxSceneDelegate addRuntimeInitializer:]`). `create` no longer adds an engine package.
  - How React Native's iOS core is built is the app's own setting: `ios.prebuiltCore` in the app's config
    (`package.json` `astryx`, or the Expo plugin's options) is written as its own Podfile line,
    `astryx_react_native_core(prebuilt: …)`. Without the key, React Native's default applies (the prebuilt core);
    before, linking built the core from source. `create` writes `"ios": {"prebuiltCore": false}` into new apps, so
    tool-made apps keep the source build, which compiles out the prebuilt Release core's assertions (an iOS watchdog
    stop when a long list unmounts). A developer's `RCT_USE_PREBUILT_RNCORE` for one `pod install` still wins.
  - Migration: an app that relied on the source build adds `"astryx": {"ios": {"prebuiltCore": false}}` (Expo:
    `ios: {prebuiltCore: false}` in the plugin options); a hand-written Podfile calls
    `astryx_react_native_core(prebuilt: false)` before `use_react_native!`. `astryx_capabilities(…)` takes the
    capability list only: `prebuilt_core:`, `hermes:` and `static_hermes:` are dropped outright (pod install stops on
    them), so remove them. `ios.hermes` in the options has no effect.
- **The native controls and the navigation hosts link in every app.** The `controls` capability (native button, text
  field, date pickers, slider, segmented control, paste control, swipe row, drag snap, zoom pager, pan and zoom
  surface, pinch source) and the `navigation` capability (the native stack and tab hosts) build with core: on iOS
  into `AstryxPlatform/Core` (no `AstryxPlatform/Controls` or `AstryxPlatform/Navigation` subspec, and no
  `AstryxPlatform-Controls` or `AstryxPlatform-Navigation` Swift package product), on Android in the platform
  module's always-built sources, with Material 3, AndroidX Fragment and AndroidX Transition among core's libraries.
  `./controls`, `AstryxPlatform.linkState('controls' | 'navigation')` and the linked list keep the names; listing
  either in a capability list is accepted and links nothing more. The opt-in capabilities are `camera`, `media`,
  `microphone`, `pdf`, `photos` and `web`. Size: a created release app that listed neither grows by about 3.05 MB
  (Android APK, arm64, no R8; Material 3 is most of it) and 2.24 MB (iOS executable); an app that listed both is
  unchanged.
- The hermetic export helper (`platform/shell/hermetic.js`, `hermetic-ios.sh`, `hermetic-android.sh`) is no longer in
  the package.
- First canary in this repository: the components, the router, the theme, the native platform layer for iOS and
  Android, and the `astryx rn` commands. The package is a lab package: it publishes to the `canary` tag only, at the
  version of `@astryxdesign/core` for the same commit.
- The stack navigator (`createStack`, its options and option helpers, `StackHeader` and its parts, the screen scroll
  helpers, `StackActions`, `stackRouter` and the stack types) ships in `./navigation` with the rest of the router: the
  package is in lab as a whole, so it has no `./unstable/*` entries.
- Neutral on iOS and Android: every text role (headings 1 to 6, large, body, label, supporting, code) takes the size and
  line height of Neutral's touch text at every width, and `size.elementSm/Md/Lg` are 28 / 36 / 44 on both platforms;
  inside the header and tab bars Neutral's controls keep their bar sizes.
- Neutral on iOS: a md Button that the library draws (the default presentation) is 34.333 tall, from the new optional
  token `size.buttonMd` (custom property `--size-button-md`); Android keeps 40. A glass Button (`surface="glass"`)
  keeps its touch-target capsule (44 on iOS, 48 on Android), and inside the header and tab bars Neutral's controls keep
  their bar sizes. Other md controls keep `size.elementMd`; a theme that sets no `size.buttonMd` draws Button md at
  `size.elementMd` on iOS and 40 on Android. In a connected group (ButtonGroup, InputGroup) a md Button takes the
  group's control height, `size.elementMd`, in every theme: on Android it is 32 in Stone and the other themes with a 32
  field (was 40, taller than the field).
- iOS native button: the fitting size rounds up to the device pixel instead of whole points, so the medium button
  reports 34.333 pt at 3x.
- The default drawn header gives AppHeader a stack screen's `headerLargeTitleEnabled` as `titleDisplayMode` (false:
  inline, true: large; unset keeps the large default), and `AppHeader.ForNavigation` gives it the chrome's header
  `large` / `inline` as `titleDisplayMode` (`floating` stays the variant). A drawn stack screen under the default
  header with `headerLargeTitleEnabled: false`, and `AppHeader.ForNavigation` under an `inline` chrome, draw the inline
  title.
- Android: `ListGroupedPage` pads its content's bottom by the same rule as `ScreenScroll`, `useScreenScrollProps` and
  `useScreenContentStyle`: the screen's bottom inset (the navigation bar where the screen's frame reaches it, a tab bar
  over that edge) less chrome laid out in flow below the scroll view (a keyboard composer); outside a screen, the
  window's bottom inset plus the app's chrome over that edge. The last group ends above the navigation bar when scrolled
  to the end; with 3-button navigation it stopped inside the bar. Inside a router screen, a sheet that stops short of
  the bottom and a page above a composer get no extra room. The caller's bottom padding in its `contentContainerStyle`
  (`paddingBottom`, `paddingBlockEnd`, `paddingBlock` or `paddingVertical`, in React Native's order) counts as room it
  already has: a number is compared (the larger of that number and the page's gap plus room is used); a non-numeric one
  (a percentage) stays as given, with no room added, and a `padding` shorthand does not set the bottom; a
  `contentInsetAdjustmentBehavior` of `never` opts out. The screen scroll helpers pad the navigation bar on Android
  screens with no bottom bar and under chrome reported with `useReportChromeInset` too (before, only under a native or
  drawn tab bar). iOS is unchanged.
- Component docs for the Astryx CLI: a component has a `<Name>.doc.mjs` beside its source in the CLI's
  `ComponentDoc` shape (usage with the React Native differences from the web component, the React Native props and,
  where the component has them, code examples), and the integration manifest declares `components: './src'`, so
  `astryx component <Name>` answers for a React Native app. That covers every component the package exports with its
  own source under `src/`: the catalog components, the library additions, the providers, surfaces and Pressable (not
  `./internal` or the native views under `platform/`). Each doc names its import: the package root, or the entry that
  exports the component. A component neither `@astryxdesign/core` nor `@astryxdesign/lab` exports says "this library
  only" and lists notes, if any, rather than differences. The ContextMenu and Breadcrumbs docs name the menu parts exported
  there under a second name (ContextMenuItem, BreadcrumbMenuItem and their siblings) and the DropdownMenu part each is.
  A web-doc sentence that names web code this package does not have is left out and recorded in
  `scripts/component-docs-dropped.json`, with the fact it carried, reviewed by hand (restated in the doc, or web-only
  with a reason), and the web names it used are listed under the doc's differences as not offered. A test checks that
  each such component has a doc, that each doc's import is an entry that exports the component, that each doc's props
  and defaults match the component's contract (or its source, or the component's own props type where that type
  restates a prop) in React Native terms, that every documented prop whose React Native type differs in any way from the
  web component's prop (both read by the TypeScript checker all the way down, including function return types and every
  object key; the web's from `scripts/component-docs-web-prop-types.json`,
  itself checked against `@astryxdesign/core` and `@astryxdesign/lab` in this repository) has a hand-reviewed entry in
  `scripts/component-docs-prop-types-reviewed.json` for its current types, saying its words fit the React Native type or
  how they were rewritten, that no prop's default is a value its type rejects, that no "not offered" or "is web-only" name
  in a difference is a prop of the component or a name the package exports (a list led by "core's" names core's forms
  and is not checked), that no difference calls a form the component's own props type takes not offered (an object
  form written in braces, or a prop's config object, read from the component's own type), that only a component core or lab exports says it matches or differs from it, and that each doc
  example compiles against the package's types on every platform it is for, and that every sentence a doc carries word
  for word from the web component's doc (a purpose, best-practice or prop sentence; the web doc is
  `@astryxdesign/core`'s in this repository) has a hand review for its words and the component's current source saying
  React Native does what it says, with the code line (`scripts/component-docs-web-text-reviewed.json`). Web sentences
  not yet reviewed are omitted (a prop with no reviewed words reads as its name; a purpose waiting for review reads as the component's own one-line
  summary, and a best practice with any waiting sentence is left out whole, so none reads in part) and listed in
  `scripts/component-docs-web-text-backlog.json`; they come back in reviewed batches. Reviewed so far: Button,
  IconButton, Text, Heading, TextInput, Card, Dialog, DialogHeader, DropdownMenu, DropdownMenuItem, Table, TabList, Tab
  and Toast in full, and single sentences of Avatar (its `status` prop), Banner and SelectableCard (their summaries)
  and PowerSearchFilterEditor (its save-button label). It checks these code names in each doc's words: hooks; theme, registry,
  factory and parser functions; plugins; backticked calls; camelCase names; the web props each contract lists, as a
  camelCase name, `prop.key`, `prop="…"` (also of a component the sentence names), or a word right after pass,
  provide, supply, set or add; types with two capitals where a sentence says to import, type, cast, pass or use them;
  types with a leading acronym; `as` casts; browser types (any name with HTML or SVG in it); ARIA attributes; HTML
  elements in prose (div, a span item, an anchor element); names a sentence calls exported; and JSX with its props.
  Each must be something an app can use: an export of a public entry, React or React Native; a prop of a documented
  component's public type, or a field or string value of a prop's type; a key of an exported object; or a React
  Native host prop or style key. Other words pass too: a sentence that says a name is absent here (not offered, web-only,
  or has no effect) or that starts "On the web"; a name a sentence attributes to core or the web ("core's
  useTableSortable"), which compares rather than instructs; a JavaScript built-in (`Intl.…`, `Date.…` and the like); a
  type named for an app's own code (`My…`); a platform or product name (iOS, VoiceOver, SwiftUI); and the native API
  a prop maps to (an Apple framework type such as a `UI…`, `NS…` or `WK…` name, and three native property names a
  prop is passed to: showsCancelButton, allowedExternalSchemes and selectedDetentIdentifier). It also checks each recorded sentence: every name is listed as not offered, none is an
  internal name, and each carries its reviewed fact. The iOS Default theme's words move to
  `iosDefaultTheme.words.mjs`, outside the component docs.
- `ChromeRoute` (TabBar.ForNavigation's navigator state): a nested route's `key` is optional. A nested navigator's
  partial state (a deep link's, before that navigator mounts) leaves its routes' keys out, so a tab navigator's
  `tabBar` render prop passes its props straight to `TabBar.ForNavigation`. Code that reads
  `route.state.routes[i].key` handles `undefined`.
