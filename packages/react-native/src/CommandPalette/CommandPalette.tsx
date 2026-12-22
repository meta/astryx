// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPalette — a searchable launcher for commands, navigation and actions (core CommandPalette).
 * @input isOpen, onOpenChange, searchSource, input, footer, emptySearchText, emptyBootstrapText, value + onValueChange,
 *   label, isInline; id/isHidden on the panel
 * @output a panel: query field (default CommandPaletteInput), results (CommandPaletteList of group headings and
 *   CommandPaletteItem rows, or CommandPaletteEmpty), footer (default CommandPaletteFooter)
 * @position opened by the caller: a bottom sheet on a compact window (B09 Popover's 768 × 500 rule), a centred dialog
 *   elsewhere; `isInline` draws it in place (documentation previews)
 * RN/system control: B09's RN `Modal` host (ModalHost: scrim, Android back, VoiceOver escape) with B09's panels drawn
 *   here, because Dialog and BottomSheet wrap children in a ScrollView where a FlatList cannot window. Results window
 *   with React Native `FlatList`. Search, grouping, highlight and announcements: see the body comments.
 */
import React from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  useWindowDimensions,
  useAnimatedValue,
} from 'react-native';
import {
  KeyboardDockView,
  isKeyboardDockFollowingAvailable,
} from '../../platform/src/keyboard/KeyboardDockView';
import type {KeyboardDockChange} from '../../platform/src/keyboard/KeyboardDockView';
import type {RNBaseProps} from '../contract/base';
import {ModalHost} from '../Dialog/internal/ModalHost';
import {usePresence} from '../Dialog/internal/presence';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {formatCountMessage, useStrings} from '../i18n/strings';
import {IconButton} from '../IconButton/IconButton';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {
  isSearchPromise,
  type SearchableItem,
  type SearchResult,
} from '../internal/searchSource';
import {isAndroid} from '../platform/constants';
import {useNativeDragSnap} from '../platform/gestures/dragSnap';
import type {DragSnapDismissEvent} from '../../platform/src/index';
import {
  add,
  animate,
  interpolate,
  motionFromAnimated,
  useDerivedMotion,
  useMotionDrag,
  useMotionStyle,
  useMotionTransitions,
  useMotionValue,
  type MotionDragSpec,
} from '../internal/motion/motion';
import {useWindowInsetsSnapshot} from '../platform/insets';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {
  COMMAND_PALETTE_CONTRACT,
  type CommandPaletteCoreProps,
} from './CommandPalette.contract';
import {
  COMMAND_PALETTE_COMPACT,
  COMMAND_PALETTE_DIALOG_FRACTION,
  COMMAND_PALETTE_MAX,
  COMMAND_PALETTE_SHEET_FRACTION,
  COMMAND_PALETTE_SWIPE,
  useCommandPaletteStyles,
} from './CommandPalette.styles';
import {CommandPaletteEmpty} from './CommandPaletteEmpty';
import {CommandPaletteFooter} from './CommandPaletteFooter';
import {CommandPaletteInput} from './CommandPaletteInput';
import {CommandPaletteItem} from './CommandPaletteItem';
import {CommandPaletteList} from './CommandPaletteList';
import {
  CommandPaletteContext,
  type CommandPaletteContextValue,
} from './internal/context';
import {GroupHeading} from './internal/GroupHeading';
import {useKeyboardHeight} from './internal/keyboard';
import {ResultContent} from './internal/ResultContent';
import {groupResults} from './internal/results';
import {ScrollerBoundary} from './internal/scroller';
import {wordsOf} from './internal/slotContent';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type CommandPaletteProps = CommandPaletteCoreProps & RNBaseProps;

const core = COMMAND_PALETTE_CONTRACT.core;
const DEFAULT_EMPTY_SEARCH = String(core.emptySearchText?.default ?? '');
const DEFAULT_EMPTY_BOOTSTRAP = String(core.emptyBootstrapText?.default ?? '');
const DEFAULT_LABEL = String(core.label?.default ?? '');

interface Results {
  readonly items: ReadonlyArray<SearchableItem>;
  readonly isPending: boolean;
  /** The query these results answer. */
  readonly query: string;
}

export function CommandPalette({
  isOpen,
  onOpenChange,
  searchSource,
  input,
  footer,
  emptySearchText = DEFAULT_EMPTY_SEARCH,
  emptyBootstrapText = DEFAULT_EMPTY_BOOTSTRAP,
  value,
  onValueChange,
  label = DEFAULT_LABEL,
  isInline = false,
  id,
  isHidden,
}: CommandPaletteProps): React.JSX.Element | null {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('CommandPalette', inspectBase);
  const s = useCommandPaletteStyles();
  const strings = useStrings();
  const window = useWindowDimensions();
  // The window's insets: the palette's Modal spans the window even inside a natively padded screen.
  const insets = useWindowInsetsSnapshot().insets;
  const isScreenReader = useScreenReaderEnabled();
  const [query, setQueryWords] = React.useState('');
  const [results, setResults] = React.useState<Results>({
    items: [],
    isPending: false,
    query: '',
  });
  const [highlight, setHighlight] = React.useState<string | null>(null);
  const ticket = React.useRef(0);
  const source = React.useRef(searchSource);
  source.current = searchSource;

  // Search (core SearchSource): an empty query shows `bootstrap()` (nothing without one); any other query runs
  // `search(query, context)`. A list is shown at once; for a promise, `context.update(items)` shows rows early and the
  // previous rows stay until the answer. A newer query (or closing) discards an older answer.
  const run = React.useCallback((words: string) => {
    ticket.current += 1;
    const mine = ticket.current;
    const show = (items: ReadonlyArray<SearchableItem>, isPending: boolean) => {
      if (ticket.current === mine) {
        setResults({items, isPending, query: words});
      }
    };
    let answer: SearchResult;
    if (words === '') {
      const load = source.current.bootstrap;
      answer = load ? load.call(source.current) : [];
    } else {
      answer = source.current.search(words, {
        update: items => show(items, true),
      });
    }
    if (isSearchPromise(answer)) {
      // The previous rows stay until the answer arrives (no flash of the empty state between keystrokes).
      setResults(current =>
        ticket.current === mine
          ? {items: current.items, isPending: true, query: words}
          : current,
      );
      answer.then(
        items => show(items, false),
        () => show([], false),
      );
    } else {
      show(answer, false);
    }
  }, []);

  // Each opening starts from an empty query and the bootstrap results.
  React.useEffect(() => {
    if (isOpen) {
      setQueryWords('');
      setHighlight(null);
      run('');
    } else {
      ticket.current += 1;
    }
  }, [isOpen, run]);
  React.useEffect(
    () => () => {
      ticket.current += 1;
    },
    [],
  );

  // Results are grouped by auxiliaryData.group (internal/results); the first drawn result is highlighted until a hover
  // moves the highlight; Enter in the query field selects it; selecting reports onValueChange(id) and closes.
  const {rows, ordered} = React.useMemo(
    () => groupResults(results.items),
    [results.items],
  );
  const highlighted = ordered.some(item => item.id === highlight)
    ? highlight
    : (ordered[0]?.id ?? null);
  const hasResults = ordered.length > 0;

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const latest = React.useRef({onValueChange, close, highlighted});
  latest.current = {onValueChange, close, highlighted};
  const context = React.useMemo<CommandPaletteContextValue>(
    () => ({
      query,
      setQuery: words => {
        setQueryWords(words);
        run(words);
      },
      highlighted,
      setHighlighted: setHighlight,
      selectedValue: value,
      select: picked => {
        latest.current.onValueChange?.(picked);
        latest.current.close();
      },
      submit: () => {
        const target = latest.current.highlighted;
        if (target === null) {
          return;
        }
        latest.current.onValueChange?.(target);
        latest.current.close();
      },
      isInline,
      isPending: results.isPending,
      hasResults,
    }),
    [query, run, highlighted, value, isInline, results.isPending, hasResults],
  );

  // One announcement per settled search: the count, or the empty-search words (never for the bootstrap list).
  const isSettled =
    isOpen &&
    results.query !== '' &&
    results.query === query &&
    !results.isPending;
  const emptyWords = wordsOf(emptySearchText);
  useAnnounceOnChange(
    isSettled
      ? hasResults
        ? formatCountMessage(
            strings,
            strings.resultCount,
            ordered.length,
            strings.resultCountOne,
          )
        : emptyWords
      : undefined,
  );

  const emptyContent = query === '' ? emptyBootstrapText : emptySearchText;
  const showEmpty = !hasResults && !results.isPending;
  const list = (
    <CommandPaletteList {...(id !== undefined ? {id: `${id}-list`} : null)}>
      {hasResults
        ? rows.map(row =>
            row.kind === 'heading' ? (
              <GroupHeading key={row.key} heading={row.label} />
            ) : (
              <CommandPaletteItem
                key={`item:${row.item.id}`}
                value={row.item.id}
                {...(id !== undefined
                  ? {id: `${id}-item-${row.item.id}`}
                  : null)}>
                <ResultContent item={row.item} />
              </CommandPaletteItem>
            ),
          )
        : showEmpty
          ? [
              <CommandPaletteEmpty key="empty">
                {emptyContent}
              </CommandPaletteEmpty>,
            ]
          : []}
    </CommandPaletteList>
  );

  const body = (
    <CommandPaletteContext.Provider value={context}>
      <SurfaceContent inset={null}>
        <View style={s.inputRow}>{input ?? <CommandPaletteInput />}</View>
        <View style={s.divider} />
        <View style={s.results}>{list}</View>
        {footer ?? <CommandPaletteFooter />}
      </SurfaceContent>
    </CommandPaletteContext.Provider>
  );

  const base = baseTargetProps(inspectBase);

  // The surface is chosen as the palette opens and kept until it closes (B09 Popover's rule).
  const isCompactWindow =
    window.width < COMMAND_PALETTE_COMPACT.width ||
    window.height < COMMAND_PALETTE_COMPACT.height;
  const form = React.useRef<'dialog' | 'sheet'>(
    isCompactWindow ? 'sheet' : 'dialog',
  );
  const wasOpen = React.useRef(false);
  if (isOpen && !wasOpen.current) {
    form.current = isCompactWindow ? 'sheet' : 'dialog';
  }
  wasOpen.current = isOpen;

  const keyboard = useKeyboardHeight(isOpen && !isInline && isHidden !== true);

  if (isInline) {
    if (!isOpen) {
      return null;
    }
    return (
      <View {...base} accessible={false} style={[s.panel.inline, base.style]}>
        <View style={s.column}>{body}</View>
      </View>
    );
  }
  if (form.current === 'sheet') {
    return (
      <PaletteSheet
        isOpen={isOpen}
        isHidden={isHidden === true}
        id={id}
        label={label}
        base={base}
        close={close}
        keyboard={keyboard}
        windowHeight={window.height}
        insets={insets}
        showClose={isScreenReader}
        closeLabel={strings.close}>
        {body}
      </PaletteSheet>
    );
  }
  const maxHeight = Math.min(
    COMMAND_PALETTE_MAX.height,
    (window.height - keyboard) * COMMAND_PALETTE_DIALOG_FRACTION,
  );
  return (
    <ModalHost
      isOpen={isOpen}
      animation="fade"
      onEscape={close}
      onBackdrop={close}
      contentStyle={[
        s.layout.dialog,
        {paddingBottom: keyboard > 0 ? keyboard : insets.bottom},
      ]}
      isHidden={isHidden === true}
      {...(id !== undefined ? {testID: `${id}-modal`} : null)}>
      <View
        {...base}
        role="dialog"
        accessibilityLabel={label}
        accessibilityViewIsModal
        style={[s.panel.dialog, {maxHeight}, base.style]}>
        <ScrollerBoundary>
          <View style={s.column}>{body}</View>
        </ScrollerBoundary>
      </View>
    </ModalHost>
  );
}

interface PaletteSheetProps {
  readonly isOpen: boolean;
  readonly isHidden: boolean;
  readonly id: string | undefined;
  readonly label: string;
  readonly base: ReturnType<typeof baseTargetProps>;
  readonly close: () => void;
  readonly keyboard: number;
  readonly windowHeight: number;
  readonly insets: {top: number; bottom: number};
  readonly showClose: boolean;
  readonly closeLabel: string;
  readonly children: React.ReactNode;
}

/** One native step (no motion): resets the drag's value. */
const JUMP = {type: 'jump'} as const;

/** The phone form: B09 BottomSheet's panel in B09's Modal host, sliding with B09's presence motion, lifted above the keyboard. */
function PaletteSheet({
  isOpen,
  isHidden,
  id,
  label,
  base,
  close,
  keyboard,
  windowHeight,
  insets,
  showClose,
  closeLabel,
  children,
}: PaletteSheetProps): React.JSX.Element | null {
  const s = useCommandPaletteStyles();
  const {presented, progress, reduced} = usePresence(isOpen && !isHidden);
  const drag = useAnimatedValue(0);
  const panelHeight = React.useRef(0);
  const [measuredHeight, setMeasuredHeight] = React.useState(0);
  const latestClose = React.useRef(close);
  latestClose.current = close;
  // Swipe down on the handle strip (B09 BottomSheet's gesture): far or fast enough closes, else the panel settles back.
  // a11y-alternative: the Close button (drawn while a screen reader runs), the escape gesture (ModalHost onEscape) and
  // Android back run the same `close`.
  // With the native drag-and-snap view the strip is that view: it moves the panel on the UI thread. A release past the
  // line, or a flick, closes, and the panel keeps going at the finger's speed. Without the view the responder drags.
  const NativeDrag = useNativeDragSnap();
  const transitions = useMotionTransitions();
  const dragY = useMotionValue(0);
  // A dismissing drag freezes the view's props until the palette opens again (the view also holds after a dismissal).
  const [isLeaving, setLeaving] = React.useState(false);
  const leavingLine = React.useRef(0);
  // The scrim fades natively with the panel's exit (the palette closes only after it, so its window's fade comes late).
  const scrimFade = useMotionValue(1);
  const scrimStyle = useMotionStyle(() => ({opacity: scrimFade}), [scrimFade]);
  const dragSpec = React.useMemo<MotionDragSpec>(
    () => ({
      axis: 'y',
      claim: COMMAND_PALETTE_SWIPE.claim,
      detents: [0],
      rest: 0,
      y: {
        before: 'held',
        after: 'free',
        // Frozen while the panel leaves: closing drops the keyboard inset, which grows the panel.
        dismissAfter: isLeaving
          ? leavingLine.current
          : measuredHeight * COMMAND_PALETTE_SWIPE.dismissFraction,
      },
      dismissFlick: {
        velocity: COMMAND_PALETTE_SWIPE.dismissVelocity,
        minTravel: 0,
      },
      isEnabled: isLeaving || (isOpen && !isHidden),
      settle: transitions.spring('smooth', {overshootClamping: true}),
    }),
    [measuredHeight, isOpen, isHidden, isLeaving, transitions],
  );
  const onNativeDismiss = React.useCallback(
    ({velocity}: DragSnapDismissEvent) => {
      // The panel keeps going down at the finger's speed; the palette closes once it has left. Nothing re-renders
      // meanwhile: a commit would write the panel's last JavaScript position (its rest) for a frame (seen on iOS).
      // Under Reduce Motion it goes back in place and fades with the palette.
      leavingLine.current =
        panelHeight.current * COMMAND_PALETTE_SWIPE.dismissFraction;
      let closed = false;
      const closeOnce = () => {
        if (!closed) {
          closed = true;
          setLeaving(true);
          latestClose.current();
        }
      };
      if (transitions.reduced) {
        animate(dragY, 0, transitions.spring('smooth'));
        closeOnce();
        return;
      }
      animate(scrimFade, 0, transitions.timing('exit'));
      animate(
        dragY,
        panelHeight.current,
        transitions.spring('smooth', {
          velocity: velocity * 1000,
          overshootClamping: true,
        }),
        closeOnce,
      );
    },
    [dragY, scrimFade, transitions],
  );
  // An opening starts with the panel in place, whatever the last drag left (a dismissal carried it down).
  React.useLayoutEffect(() => {
    if (isOpen) {
      animate(dragY, 0, JUMP);
      animate(scrimFade, 1, JUMP);
      setLeaving(false);
    }
  }, [isOpen, dragY, scrimFade]);
  const nativeDrag = useMotionDrag(
    dragSpec,
    {y: dragY},
    {onDismiss: onNativeDismiss},
  );
  const responder = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dy) > COMMAND_PALETTE_SWIPE.claim &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) =>
          drag.setValue(Math.max(0, gesture.dy)),
        onPanResponderRelease: (_, gesture) => {
          const far =
            gesture.dy >
              panelHeight.current * COMMAND_PALETTE_SWIPE.dismissFraction ||
            gesture.vy > COMMAND_PALETTE_SWIPE.dismissVelocity;
          if (far) {
            latestClose.current();
          }
          drag.setValue(0);
        },
        onPanResponderTerminate: () => drag.setValue(0),
      }),
    [drag],
  );

  // Android with the platform's keyboard dock (AstryxKeyboardDock r3): the sheet's rise is the IME's own motion, on the
  // UI thread. React Native's Android keyboard event (the shared frame, `keyboard`) carries the END inset and arrives
  // ~4 frames before the IME moves, so a lift laid out from it (the Modal content's bottom padding) snapped the panel a
  // keyboard's height up over the still-hidden IME, leaving the scrim showing below it (up to 131 px), and on
  // hide dropped it before the IME had gone. Here the panel sits in a keyboard dock filling the window that moves it by a
  // translation following the IME's animated inset frame by frame (WindowInsetsAnimationCompat); JavaScript lays the lift
  // out only at the dock's settled report (`dockedIme`), where that translation is 0 again: no lift from the keyboard
  // event, no JavaScript per frame. The panel keeps its resting height throughout; its rise stops where its top meets the
  // window's top inset (`room`), and the part of it the IME covers is its own bottom padding (`under`), so its content
  // ends on the IME's top once settled exactly where the laid-out lift puts it (BottomSheet's native lift,
  // BottomSheet.shared.tsx, the same arithmetic). iOS, the dialog form and binaries without the dock keep the lift below.
  const liftsNatively =
    isAndroid() && !isHidden && isKeyboardDockFollowingAvailable();
  const [dockedIme, setDockedIme] = React.useState(0);
  const [startedIme, setStartedIme] = React.useState(0);
  const onDockChange = React.useCallback((change: KeyboardDockChange) => {
    const next = change.height > 0 ? change.height : 0;
    if (change.settled) {
      setDockedIme(previous => (previous === next ? previous : next));
      setStartedIme(previous => (previous === 0 ? previous : 0));
    } else {
      setStartedIme(previous => (previous === next ? previous : next));
    }
  }, []);
  // A closed palette's dock is gone with its window: the next opening starts from no lift.
  React.useEffect(() => {
    if (!isOpen) {
      setDockedIme(0);
      setStartedIme(0);
    }
  }, [isOpen]);
  const restHeight = Math.max(
    0,
    Math.min(
      windowHeight - insets.top,
      windowHeight * COMMAND_PALETTE_SHEET_FRACTION,
    ),
  );
  const room = Math.max(0, windowHeight - insets.top - restHeight);
  // The rise for a docked IME of window band `ime` (dp, the navigation bar included): its height less the bottom
  // padding the panel already has at rest (the navigation bar), within the room.
  const liftFor = (ime: number): number =>
    ime > 0 ? Math.max(0, Math.min(ime - insets.bottom, room)) : 0;
  // The IME the dock is following: the keyboard event's or the dock's start report's end height (both arrive before the
  // IME moves; neither lays anything out), else the dock's last settled one (held through a hide until its end).
  const followedIme =
    keyboard > 0 ? keyboard : startedIme > 0 ? startedIme : dockedIme;
  const under = (ime: number): number =>
    ime > 0 ? ime - liftFor(ime) : insets.bottom;
  const lift = liftFor(dockedIme);

  const available = windowHeight - insets.top - keyboard;
  const height = liftsNatively
    ? restHeight
    : Math.max(
        0,
        Math.min(available, windowHeight * COMMAND_PALETTE_SHEET_FRACTION),
      );
  const paddingBottom = liftsNatively
    ? under(dockedIme)
    : keyboard > 0
      ? 0
      : insets.bottom;
  const sizeStyle = React.useMemo(
    () => ({height, paddingBottom}),
    [height, paddingBottom],
  );
  const enter = reduced
    ? 0
    : progress.interpolate({
        inputRange: [0, 1],
        outputRange: [windowHeight, 0],
      });
  const motion = {
    opacity: reduced ? progress : 1,
    transform: [{translateY: Animated.add(enter, drag)}],
  };
  // The native drag's panel motion: one style object across renders (the keyboard dock re-renders the panel while it
  // moves), the presence's rise plus the drag.
  const present = useDerivedMotion(
    () => motionFromAnimated(progress),
    [progress],
  );
  const nativeTranslate = useDerivedMotion(
    () =>
      reduced
        ? add(dragY, 0)
        : add(
            interpolate(present, {
              inputRange: [0, 1],
              outputRange: [windowHeight, 0],
            }),
            dragY,
          ),
    [present, dragY, reduced, windowHeight],
  );
  const nativeMotion = useMotionStyle(
    () => ({
      opacity: reduced ? present : 1,
      transform: [{translateY: nativeTranslate}],
    }),
    [present, nativeTranslate, reduced],
  );
  // One style object across renders: on Android a re-render puts a natively driven prop back to a stale value.
  const panelMotion = isHidden
    ? null
    : NativeDrag !== null
      ? nativeMotion
      : motion;
  const panelStyle = React.useMemo(
    () => [s.panel.sheet, sizeStyle, panelMotion, base.style],
    [s, sizeStyle, panelMotion, base.style],
  );
  const panel = (
    <Animated.View
      {...base}
      role="dialog"
      accessibilityLabel={label}
      accessibilityViewIsModal
      onLayout={event => {
        const next = event.nativeEvent.layout.height;
        panelHeight.current = next;
        setMeasuredHeight(previous => (previous === next ? previous : next));
      }}
      style={panelStyle}>
      {NativeDrag !== null ? (
        <NativeDrag
          {...nativeDrag.viewProps}
          style={s.handle.strip}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          {...(id !== undefined ? {testID: `${id}-handle`} : null)}>
          <View style={s.handle.bar} />
        </NativeDrag>
      ) : (
        <View
          {...responder.panHandlers}
          style={s.handle.strip}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          {...(id !== undefined ? {testID: `${id}-handle`} : null)}>
          <View style={s.handle.bar} />
        </View>
      )}
      {showClose ? (
        <View style={s.close.row}>
          <IconButton
            label={closeLabel}
            icon="close"
            variant="ghost"
            size="sm"
            onClick={close}
            {...(id !== undefined ? {id: `${id}-close`} : null)}
          />
        </View>
      ) : null}
      <ScrollerBoundary>
        <View style={s.sheetColumn}>{children}</View>
      </ScrollerBoundary>
    </Animated.View>
  );
  return (
    <ModalHost
      isOpen={isHidden ? isOpen : presented}
      animation="fade"
      onEscape={close}
      onBackdrop={close}
      {...(NativeDrag !== null ? {scrimStyle} : null)}
      padInsets={false}
      contentStyle={
        liftsNatively
          ? s.layout.sheet
          : [s.layout.sheet, {paddingBottom: keyboard}]
      }
      isHidden={isHidden}
      {...(id !== undefined ? {testID: `${id}-modal`} : null)}>
      {liftsNatively ? (
        // The native lift (above): a touch-through dock filling the window over the scrim (which never moves), laid out
        // with the settled lift. Its translation is its laid-out inset (`bottomInset`: the lift plus the part of the
        // panel under the IME) less where the IME's animated inset puts the panel's content (KeyboardDockMath:
        // max(`restingInset`, IME now)), so the content's bottom never stands above the IME's top and the panel's bottom
        // never leaves a gap over it; 0 once the lift laid out matches.
        <KeyboardDockView
          pointerEvents="box-none"
          bottomInset={lift + under(followedIme)}
          restingInset={under(followedIme)}
          onKeyboardDockChange={onDockChange}
          style={[
            StyleSheet.absoluteFill,
            s.layout.sheet,
            {paddingBottom: lift},
          ]}
          {...(id !== undefined ? {testID: `${id}-lift`} : null)}>
          {panel}
        </KeyboardDockView>
      ) : (
        panel
      )}
    </ModalHost>
  );
}
