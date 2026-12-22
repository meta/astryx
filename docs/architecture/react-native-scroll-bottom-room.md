---
schema_version: 1
template_version: 3
kind: architecture
id: architecture:react-native-scroll-bottom-room
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
owners: [imdreamrunner]
applies_to:
  [
    packages/react-native/src/platform/internal/scrollContentBottom.ts,
    packages/react-native/src/navigation/core/insets.tsx,
    packages/react-native/src/navigation/chrome/screen.tsx,
    packages/react-native/src/List/groupedListMetrics.tsx,
    packages/react-native/src/internal/modalWindow.tsx,
  ]
verified_by:
  [
    packages/react-native/src/List/groupedListMetrics.test.tsx,
    packages/react-native/src/navigation/hosts.test.tsx,
  ]
deciding_specs: [spec:AST-112/DEC-9]
---

# React Native scroll bottom room architecture

## Contract at a glance

| Area                    | Contract                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governing contract      | `spec:AST-112` DEC-9: the core holds safe-area insets and measures its own insets.                                                                                                                                                                                                                                                                                                      |
| System behavior         | On Android, each router screen computes one bottom room for its scroll content. The screen scroll helpers and `ListGroupedPage` both pad that room, so a grouped page and a screen scroll view in the same place end at the same bottom.                                                                                                                                                |
| End-user impact         | On Android, the last row of a screen scroll view and the last group of a grouped page end above the navigation bar and any bar over it. Inside a router screen, above a keyboard composer and in a sheet that stops short of the bottom, they get no extra room. Outside a router screen, a grouped page pads the window's bottom inset plus the app's chrome (INV2). iOS is unchanged. |
| Builder impact          | A library scroll surface that sits inside a router screen as the screen's scroll content and pads Android's bottom edge reads `useScrollContentBottomInset()` and does not combine `useInsets()` and `useChromeInsets()` itself. Surfaces that span the window or lay out their own frame (`AppShell`, `Drawer`, the drawn `BottomSheet` body) keep their window-inset rule.            |
| Compatibility/readiness | Package-internal; no entry exports the module, and no public API changes.                                                                                                                                                                                                                                                                                                               |
| Review checks           | Reject a second Android bottom rule in a library surface that is a router screen's scroll content; an export of the module from an entry, or from a file an entry re-exports; an import of `navigation/` from a component outside it to get this value; padding of the window's inset where the screen's frame does not reach it.                                                       |
| Governing rules         | `spec:AST-112` DEC-9.                                                                                                                                                                                                                                                                                                                                                                   |

This table is a review projection; the body below is authoritative.

## Purpose

Android has no automatic scroll-view inset adjustment, and an app runs edge to
edge, so a scroll view pads its own bottom. This record owns the one rule that
gives that bottom room, and the internal module that carries it from a router
screen to the library scroll surfaces that pad it.

The existing inset modules do not carry it. `platform/insets.ts` gives the
window's insets (`useInsets()`) and the chrome beyond them (`useChromeInsets()`).
Inside a screen that chrome includes chrome laid out in flow below the scroll
view, and the window's inset stays the same where the screen's frame stops short
of the window's bottom, so their sum pads too much there. That file is also
re-exported by an entry, so a value placed in it is public. The screen hooks in
`navigation/core/insets.tsx` hold the screen's numbers, but components outside
`navigation/`, such as `ListGroupedPage`, do not import from it.

## System model

1. `ScreenInsetsProvider` (`navigation/core/insets.tsx`) computes the screen's
   bottom room from its content insets and provides it through
   `ScrollContentBottomProvider` (`platform/internal/scrollContentBottom.ts`).
2. `useScrollContentBottomInset()` returns the bottom room of the nearest
   screen. Outside any screen it returns the window's bottom inset plus the
   app's chrome over the bottom edge.
3. `useScreenContentPadding` (`navigation/chrome/screen.tsx`), behind
   `ScreenScroll`, `useScreenScrollProps` and `useScreenContentStyle`, pads that
   room on Android.
4. `ListGroupedPage` (`List/groupedListMetrics.tsx`) pads its section gap plus
   that room on Android. A numeric bottom padding in its content style
   (`paddingBottom`, `paddingBlockEnd`, `paddingBlock` or `paddingVertical`, in
   React Native's order) counts as room it already has; a non-numeric one stays
   as given; `contentInsetAdjustmentBehavior="never"` turns it off.
5. A modal window (`ModalWindow`: Dialog, AlertDialog, CommandPalette, the modal
   Drawer) covers the screen's bars, so its content reads the window's bottom
   room (INV2), not the enclosing screen's.

## Boundaries and invariants

- **INV1 — One rule.** The bottom room is the screen's content bottom inset less
  the chrome laid out in flow below the scroll view (a keyboard accessory). The
  window's bottom inset is part of it only where the screen's frame reaches the
  window's bottom and no in-flow chrome rests on it. A drawn bar over the bottom
  edge counts by its whole height. The value is never below 0.
- **INV2 — Outside a screen.** With no screen above, and inside a modal window
  opened from a screen, the bottom room is the window's bottom inset plus the
  app's chrome over the bottom edge (`InsetsProvider` `chrome`; none inside a
  modal window).
- **INV3 — Shared readers.** Every library surface that is a router screen's
  scroll content and pads Android's bottom edge reads
  `useScrollContentBottomInset()`: `useScreenContentPadding` and
  `ListGroupedPage`. On iOS neither pads the value; the automatic adjustment
  clears the bottom edge. Surfaces that span the window or lay out their own
  frame keep their own window-inset rule and are outside this record:
  `AppShell`'s `height="fill"` scroll content, `Drawer`'s scroll content and the
  drawn `BottomSheet` body pad the window's bottom inset.
- **INV4 — Internal.** No package entry exports the module, and no file that an
  entry re-exports holds it.

## Change coupling

A change to the screen's inset computation in `navigation/core/insets.tsx`, to
the bottom padding in `navigation/chrome/screen.tsx` or `ListGroupedPage`, or to
the module itself reviews this record. The React Native Jest suites named in
`verified_by` and the public exports snapshot check prove it stays current.

## Owning code

- `packages/react-native/src/platform/internal/scrollContentBottom.ts` —
  `ScrollContentBottomProvider` and `useScrollContentBottomInset()`.
- `packages/react-native/src/navigation/core/insets.tsx` — computes each
  screen's bottom room (INV1) and provides it.
- `packages/react-native/src/navigation/chrome/screen.tsx` — the screen scroll
  helpers' Android bottom padding.
- `packages/react-native/src/List/groupedListMetrics.tsx` — `ListGroupedPage`'s
  Android bottom padding.
- `packages/react-native/src/internal/modalWindow.tsx` — resets the bottom room
  for a modal window's content.

## Deciding specs

- `spec:AST-112/DEC-9` — the core holds safe-area insets and Astryx measures its
  own insets.

## Verification

| Invariant | Evidence                                                                                                                                                                                                      | Failure signal                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| INV1      | `groupedListMetrics.test.tsx` ("bottom room on Android": a stack screen, system tabs, a host-padded bottom, a 56 dp in-flow composer, a presented sheet whose bottom is 0); `hosts.test.tsx` (screen helpers) | The page or the screen scroll props pad the window's inset under in-flow chrome or in a short sheet   |
| INV2      | `groupedListMetrics.test.tsx` (an app's chrome over the bottom edge, with no screen)                                                                                                                          | The page ends under the app's bottom chrome outside a screen                                          |
| INV3      | `groupedListMetrics.test.tsx` (the page and the screen scroll props under the same screen give the same bottom room; iOS keeps the gap alone)                                                                 | The page and the screen scroll view in the same place end at different bottoms, or iOS pads the value |
| INV4      | `public-exports.json` check (`check:generated`)                                                                                                                                                               | `ScrollContentBottomProvider` or `useScrollContentBottomInset` appears in an entry's exports          |
