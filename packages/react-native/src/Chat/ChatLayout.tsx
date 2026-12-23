// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatLayout — the shell of a full chat screen: message area, docked composer, scroll-to-latest (core ChatLayout).
 * @input children (usually ChatMessageList), composer (usually ChatComposer), emptyState, scrollButton (null hides
 *   the default), density; library addition fillsScreen (the rest of the window below its measured top); id/isHidden
 * @output a flex frame: the message area (centred, density max width and inline padding; emptyState when children is
 *   empty) above a dock holding the composer (inline padding by density, or dockInset's side inset; restingDockInset: the side inset while the keyboard does not cover the dock, default dockInset; keyboardGap: extra space above the keyboard, in the dock's keyboard padding); the scroll button floats above the dock while the reader is scrolled up
 *   and expands to "New messages" when rows arrive meanwhile
 * @position a whole screen or a flex container; the list inside owns scrolling (core's layout-root scroll and
 *   `scrollRef` are web-only)
 * RN/system control: `View`s; the dock is a KeyboardAccessoryView: its bottom padding is the keyboard's overlap while a
 *   docked keyboard shows (the shared keyboard frame and the dock's window position), else the app-fed bottom inset,
 *   the change riding the keyboard's own curve on iOS, and on iOS the composer follows an interactive dismissal frame
 *   by frame through the platform's keyboard dock (only on the focused screen). KeyboardAvoidingView was considered and
 *   not used because it needs a per-platform behaviour switch. No blur view exists in React Native core, so the dock
 *   is opaque. The dock reports its window top to a host's BottomAccessoryProvider, so a
 *   host's floating control (the Showcase nub) keeps above the composer as it keeps above the keyboard; inert without one.
 * Resting lower: with the keyboard hidden the dock rests on the app-fed bottom inset plus `dockPad`; with it up the
 *   keyboard's overlap replaces the inset. So an app that rests its composer as iOS 26.2 Messages does (28 pt above the
 *   screen's bottom, inside the home-indicator strip) wraps the layout in InsetsProvider with a smaller bottom inset,
 *   passing the screen's chrome through: `<InsetsProvider insets={{...insets, bottom: Math.min(insets.bottom, 28 -
 *   dockPad)}} chrome={useChromeInsets()}>` (insets = `useInsets()`); the keyboard-up place does not change. No prop:
 *   KeyboardAccessoryView's `restsAboveSafeArea` false would rest the composer `dockPad` above the edge, on the home
 *   indicator.
 * Accessibility: no element of its own; the default scroll button is named and hidden while not shown.
 * Composition: ChatLayoutContext — ChatMessageList registers its scroll-to-latest handle and reports its scroll
 *   position and arrivals; the default ChatLayoutScrollButton acts on them.
 */
import React from 'react';
import {
  StyleSheet,
  View,
  type HostInstance,
  type LayoutChangeEvent,
  useWindowDimensions,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {
  AccessoryFillContext,
  KeyboardAccessoryView,
  keyboardAccessoryRest,
} from '../KeyboardAccessoryView/KeyboardAccessoryView';
import {AccessorySideInsetContext} from '../KeyboardAccessoryView/internal/sideInsets';
import {chatDockSides} from './internal/dockSides';
import {isKeyboardDockAvailable} from '../../platform/src/keyboard/KeyboardDockView';
import {useBottomAccessoryReport} from '../platform/bottomAccessory';
import {isAndroid} from '../platform/constants';
import {
  measuredWindowInsets,
  useChromeInsets,
  useInsets,
} from '../platform/insets';
import {useAstryx} from '../theme/useAstryx';
import type {ChatLayoutCoreProps} from './ChatLayout.contract';
import {useChatLayoutStyles} from './ChatLayout.styles';
import {ChatLayoutScrollButton} from './ChatLayoutScrollButton';
import {
  ChatLayoutContext,
  isRenderable,
  type ChatLayoutValue,
  type ChatListHandle,
} from './internal/context';
import {FILL_REMEASURE_FRAMES, isSettledFillTop} from './internal/fillRules';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type ChatLayoutProps = ChatLayoutCoreProps & RNBaseProps;

/** fillsScreen's height: the rest of the window below the frame's window top (never negative). */
export function screenFillHeight(
  windowHeight: number,
  windowTop: number,
): number {
  return Math.max(0, windowHeight - windowTop);
}

let transcriptIds = 0;

export function ChatLayout({
  children,
  composer,
  emptyState,
  scrollButton,
  density = 'balanced',
  fillsScreen = false,
  dockChrome = 'none',
  dockInset,
  restingDockInset,
  keyboardGap,
  ...base
}: ChatLayoutProps): React.JSX.Element {
  useInspectable('ChatLayout', base);
  const s = useChatLayoutStyles();
  const strings = useStrings();
  const rootRef = React.useRef<HostInstance>(null);
  // fillsScreen (library addition): the rest of the window below the frame's measured top (the header above it).
  const window = useWindowDimensions();
  const [windowTop, setWindowTop] = React.useState<number | null>(null);
  // A measurement taken mid-transition (a presented route sliding in from below reads its top at the window's bottom,
  // or somewhere on its way up) is not the frame's place: a reading counts only when it is in the window and two
  // consecutive frames agree on it (internal/fillRules); until then the frame measures again each animation frame,
  // bounded, since a transform-driven slide lays nothing out again when it ends.
  const remeasure = React.useRef<{
    frame: number | null;
    left: number;
    lastRead: number | null;
  }>({frame: null, left: 0, lastRead: null});
  const windowHeight = window.height;
  const measureTop = React.useCallback(() => {
    if (!fillsScreen) {
      return;
    }
    const node = rootRef.current as unknown as {
      measureInWindow?: (callback: (x: number, y: number) => void) => void;
    } | null;
    node?.measureInWindow?.((_x, y) => {
      const pending = remeasure.current;
      const settled = isSettledFillTop(windowHeight, y, pending.lastRead);
      pending.lastRead = y;
      if (settled) {
        pending.left = 0;
        setWindowTop(current => (current === y ? current : y));
        return;
      }
      if (pending.frame !== null || pending.left <= 0) {
        return;
      }
      pending.left -= 1;
      pending.frame = requestAnimationFrame(() => {
        pending.frame = null;
        measureTop();
      });
    });
  }, [fillsScreen, windowHeight]);
  const startMeasuring = React.useCallback(() => {
    remeasure.current.left = FILL_REMEASURE_FRAMES;
    remeasure.current.lastRead = null;
    measureTop();
  }, [measureTop]);
  const onLayout = () => startMeasuring();
  // A rotation or window resize moves the frame without always laying it out again: measure its top again.
  React.useEffect(
    () => startMeasuring(),
    [startMeasuring, window.height, window.width],
  );
  React.useEffect(() => {
    const pending = remeasure.current;
    return () => {
      if (pending.frame !== null) {
        cancelAnimationFrame(pending.frame);
      }
    };
  }, []);
  const fill =
    fillsScreen && windowTop !== null
      ? {height: screenFillHeight(window.height, windowTop), flexGrow: 0}
      : null;
  // The dock reports its top to a host scope (platform/bottomAccessory): a host's floating control keeps above it.
  const dockReport = useBottomAccessoryReport();
  // With the platform's keyboard dock the dock is laid OVER the list: the list keeps its frame whatever the keyboard
  // does (no re-anchoring leap when it shrinks); the native dock owns the list's bottom content inset — everything the
  // composer and what it rests on cover, the keyboard included, frame by frame (`transcriptId`) — and the list pads its
  // content only by the gap the in-flow layout keeps above the dock (a value known at the first render: nothing lands
  // late for the list's own end-following). Without the dock (Android, the web, a binary without the platform's native
  // code) the dock stays in flow and the layout moves the list.
  const overlays = isKeyboardDockAvailable();
  // Under the overlay the list's frame ends where the dock's content rests with the keyboard hidden — above the strip
  // the accessory pads at rest (the window's bottom inset and the chrome beyond it: a home indicator, a tab bar; the
  // same rule the accessory applies, keyboardAccessoryRest, with its own content height as the chrome to take back
  // out). A list reaching into that strip gets UIKit's automatic bottom inset on top of the dock's, so a flick to the
  // end would rest the transcript higher than the dock's follow does (the two ends differed by that strip).
  const insets = useInsets();
  const chrome = useChromeInsets();
  const [dockContentHeight, setDockContentHeight] = React.useState(0);
  const onDockContentLayout = React.useCallback((event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    setDockContentHeight(current => (current === height ? current : height));
  }, []);
  const restStrip = keyboardAccessoryRest({
    restsAboveSafeArea: true,
    windowBottom: insets.bottom,
    chromeBottom: chrome.bottom,
    ownChrome: dockContentHeight,
  });
  // … and never inside the window's real bottom safe area. An app that feeds a smaller bottom inset than the window's
  // (InsetsProvider: a composer resting nearer the edge, as Messages' does — 20 for the window's 34) lowers the dock's
  // rest, but UIKit insets the list by the safe area its frame overlaps whatever the app says: a list ending at that
  // strip got UIKit's automatic bottom inset (the 14 pt left) on top of the dock's, so a scroll that came to rest at the
  // bottom on its own — a fling, the bounce after an interactive keyboard drag's release — rested 14 pt higher than the
  // end the list follows, and the list's own pin snapped it down once the scroll had rested (cancel-release
  // band, ~30 frames). The list's frame ends at the window's measured bottom inset whenever the app's is smaller but not
  // zero (a zero bottom is an edge this frame does not reach: a padded screen, a router screen that folds the strip into
  // chrome); the strip it gives up lies under the dock, below the composer.
  const listEnd =
    overlays && insets.bottom > 0
      ? Math.max(restStrip, measuredWindowInsets().bottom)
      : restStrip;
  const transcriptId = React.useMemo(
    () => `astryx-chat-transcript-${++transcriptIds}`,
    [],
  );
  const {space, color} = useAstryx().tokens;
  // With the native dock over the list and no chrome bar, the dock's body fill is painted by the accessory inside the
  // native dock (AccessoryFillContext), so it rides with the composer through an interactive dismissal; the dock's own
  // view stays clear (a fill there stood still at the keyboard-up place and hid the transcript above the composer).
  const fillRides = overlays && dockChrome === 'none';
  // The dock's measured height (the keyboard's padding included while it shows): the bottom inset it writes to the
  // transcript's scroll view, which the list needs for a short thread's visible height and to follow an inset change;
  // the empty state pads itself by it + the gap (the native inset reaches only the transcript's scroll view).
  const [dockHeight, setDockHeight] = React.useState(0);
  const overlay = overlays
    ? {bottomPadding: space.s6, transcriptId, dockHeight}
    : undefined;
  const {onLayout: reportDockLayout} = dockReport;
  const onDockLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      reportDockLayout(event);
      if (!overlays) {
        return;
      }
      const height = event.nativeEvent.layout.height;
      setDockHeight(current => (current === height ? current : height));
    },
    [reportDockLayout, overlays],
  );
  const list = React.useRef<ChatListHandle | null>(null);
  // Android: the list asked for the transcript's drag-down rule (`keyboardDismissMode="interactive"`, which React
  // Native's Android scroll view lacks): the accessory then names the transcript to the native keyboard dock, which hides
  // the IME when a finger drags the transcript down — on the UI thread, focus kept (Google Messages' rule). iOS keeps
  // UIKit's interactive dismissal (the overlay above).
  const [dragDismiss, setDragDismiss] = React.useState(false);
  const namesTranscript = overlays || (isAndroid() && dragDismiss);
  const [isAtLatest, setAtLatest] = React.useState(true);
  const [hasNew, setHasNew] = React.useState(false);
  const value = React.useMemo<ChatLayoutValue>(
    () => ({
      density,
      ...(overlay ? {overlay} : null),
      registerList: handle => {
        list.current = handle;
      },
      reportScroll: atLatest => {
        setAtLatest(atLatest);
        if (atLatest) {
          setHasNew(false);
        }
      },
      reportAdded: () => setHasNew(true),
      reportDragDismiss: setDragDismiss,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the overlay value's three fields are the dependency
    [
      density,
      overlay?.bottomPadding,
      overlay?.transcriptId,
      overlay?.dockHeight,
    ],
  );
  const scrollToLatest = React.useCallback(() => {
    list.current?.scrollToLatest();
    setHasNew(false);
  }, []);
  const button =
    scrollButton !== undefined ? (
      scrollButton
    ) : (
      <ChatLayoutScrollButton
        isVisible={!isAtLatest}
        {...(hasNew ? {label: strings.chatNewMessages} : null)}
        onClick={scrollToLatest}
      />
    );
  const isEmpty = React.Children.toArray(children).length === 0;
  // restingDockInset (library addition): the dock's side inset while the keyboard does not cover it; the keyboard-up
  // inset stays dockInset (or the density's). The difference is the accessory's frame padding, chosen by
  // the branch of its bottom padding (AccessorySideInsetContext), so the composer's width changes in the keyboard
  // change's one padding commit and the transcript is never laid out for it.
  const densityPad = StyleSheet.flatten(s.dockPad[density])?.paddingHorizontal;
  const dockSides = chatDockSides(
    dockInset !== undefined
      ? dockInset
      : typeof densityPad === 'number'
        ? densityPad
        : 0,
    restingDockInset,
  );
  const columnInset =
    dockInset !== undefined || dockSides.accessory !== null
      ? {paddingHorizontal: dockSides.column}
      : null;
  const baseProps = baseTargetProps(base);
  return (
    <View
      {...baseProps}
      ref={withInspectRef(baseProps, rootRef)}
      onLayout={onLayout}
      style={[s.root, fill, baseProps.style]}>
      <ChatLayoutContext.Provider value={value}>
        <View
          nativeID={transcriptId}
          style={[
            s.messages,
            overlays && s.messagesUnderDock,
            overlays && {marginBottom: listEnd},
            s.width[density],
          ]}>
          {/* The empty state clears the dock above the messages View's own end (the dock's resting strip): the dock's content height, plus the gap. */}
          {isEmpty ? (
            isRenderable(emptyState) ? (
              <View
                style={[
                  s.empty,
                  overlays && {
                    paddingBottom: Math.max(0, dockHeight - listEnd) + space.s6,
                  },
                ]}>
                {emptyState}
              </View>
            ) : null
          ) : (
            children
          )}
        </View>
      </ChatLayoutContext.Provider>
      <View
        ref={dockReport.ref}
        onLayout={onDockLayout}
        collapsable={false}
        style={[
          s.dock,
          overlays && s.dockOverlay,
          (dockChrome !== 'none' || fillRides) && s.dockClear,
        ]}>
        {isRenderable(button) ? (
          <View style={s.scrollButton} pointerEvents="box-none">
            {button}
          </View>
        ) : null}
        {/* The keyboard accessory pads below the composer by the keyboard's overlap, else the bottom inset; over the list it moves the list's content with the keyboard too; its chrome spans the frame edge to edge while the composer keeps the message column's width. */}
        <AccessoryFillContext.Provider
          value={fillRides ? color.backgroundBody : null}>
          <AccessorySideInsetContext.Provider value={dockSides.accessory}>
            <KeyboardAccessoryView
              chrome={dockChrome}
              {...(namesTranscript ? {transcriptId} : null)}
              {...(keyboardGap !== undefined ? {keyboardGap} : null)}>
              <View
                onLayout={onDockContentLayout}
                style={[
                  s.dockColumn,
                  s.dockWidth[density],
                  s.dockPad[density],
                  columnInset,
                ]}>
                {composer}
              </View>
            </KeyboardAccessoryView>
          </AccessorySideInsetContext.Provider>
        </AccessoryFillContext.Provider>
      </View>
    </View>
  );
}

ChatLayout.astryxPart = 'ChatLayout';
