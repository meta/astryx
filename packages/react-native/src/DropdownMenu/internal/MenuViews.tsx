// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/MenuViews.tsx
 * @input The menu's name, rows, header/footer, surface kind, row density, close and light-dismiss callbacks
 * @output The inside of an open menu: the root view and every drilled-in sub-menu view (one shown, the others kept
 *   mounted but hidden), each as [sheet heading] [Back row] [header] [rows, role menu] [footer]
 * @position Drawn by MenuSurface (anchored surface or bottom sheet) and MenuPreview (doc-site frame). Not exported.
 * Drill-in (core DropdownMenuSubMenu on a phone): a sub-menu row opens its view on top; its rows replace the menu's
 *   rows in the same box, led by a Back row named "Back to <parent>". Back, Android back and the VoiceOver escape
 *   gesture return to the parent view. Views below the top stay mounted (hidden from layout and screen readers), so
 *   each DropdownMenuSubMenu keeps publishing its current rows (MenuContext.publishView) while its view is shown.
 * Platform look (internal/drawnLook): on iOS and Android the anchored rows sit flush (no gap), as in UIMenu and
 *   Material 3's menu, and each view tells its rows whether to reserve a check column.
 * Focus (src/internal/a11y.ts): the first enabled row of the root view when the menu opens after mount (not when it
 *   mounts open, core `isMenuOpen`); the Back row when a view drills in. The events are sent; where VoiceOver or
 *   TalkBack land is not measured.
 */
import React from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
} from 'react-native';
import type {ColorValue} from 'react-native';
import type {HostInstance} from 'react-native';
import {useAccessibilityFocus} from '../../internal/a11y';
import {useScrollEndFade} from '../../internal/scroll/scrollEndFade';
import {formatMessage, useStrings} from '../../i18n/strings';
import {textRamp} from '../../theme/typography';
import type {MenuRowDensity} from '../DropdownMenuItem.styles';
import {useDropdownMenuStyles} from '../DropdownMenu.styles';
import {
  MenuContext,
  MenuLevelContext,
  MenuRowLayoutContext,
  type MenuContextValue,
  type MenuRowFrameReport,
  type MenuViewEntry,
} from './context';
import {hasCheckableRows} from './describeMenu';
import {useDrawnMenuFor} from './drawnLook';
import {MenuRow} from './MenuRow';
import {translucentFill} from '../../platform/capabilities/MaterialSurface.styles';
import {usePopoverStyles} from '../../Popover/Popover.styles';
import {useDropdownMenuGroupStyles} from '../DropdownMenuGroup.styles';
import {SheetTitleReportContext} from '../../internal/sheetTitle';
import {KEYBOARD_PERSIST_TAPS} from '../../internal/scroll/keyboardTaps';

export interface MenuViewsProps {
  surface: MenuContextValue['surface'];
  density: MenuRowDensity;
  /** The menu's name: the root view's menu label, the sheet heading and the first Back row's parent. */
  title: string;
  /** A visible title line above the rows (DropdownMenu/MoreMenu `title`, library addition): UIMenu's title, drawn. */
  byline?: string | undefined;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  /** Popover only: the rows scroll past this height. */
  rowsMaxHeight?: number | undefined;
  canFlyOut: boolean;
  close: () => void;
  markInside: () => void;
  /** Filled with what Android back / the escape gesture should do now: leave a drilled-in view, else close. */
  escapeRef?: React.MutableRefObject<() => void>;
  /** Move screen-reader focus to the first enabled row on mount. */
  focusOnOpen: boolean;
  /** testID of the root view's menu element (accessibilityRole="menu"). */
  menuTestID?: string | undefined;
  /** The root view's rows height once known (the anchored surface sizes the rows' room from it). */
  onRowsHeight?: ((height: number) => void) | undefined;
  children: React.ReactNode;
}

type Listener = () => void;

export function MenuViews({
  surface,
  density,
  title,
  byline,
  header,
  footer,
  rowsMaxHeight,
  canFlyOut,
  close,
  markInside,
  escapeRef,
  focusOnOpen,
  menuTestID,
  onRowsHeight,
  children,
}: MenuViewsProps): React.JSX.Element {
  const s = useDropdownMenuStyles();
  const popoverStyles = usePopoverStyles();
  const groupStyles = useDropdownMenuGroupStyles();
  const drawn = useDrawnMenuFor(density === 'touch' ? null : surface);
  const strings = useStrings();
  const [stack, setStack] = React.useState<readonly string[]>([]);
  const stackRef = React.useRef(stack);
  stackRef.current = stack;
  const entries = React.useRef(new Map<string, MenuViewEntry>());
  const listeners = React.useRef(new Map<string, Set<Listener>>());
  const first = React.useRef<HostInstance | null>(null);

  const closeRef = React.useRef(close);
  closeRef.current = close;
  const markRef = React.useRef(markInside);
  markRef.current = markInside;

  const context = React.useMemo<MenuContextValue>(
    () => ({
      surface,
      density,
      canFlyOut,
      close: () => closeRef.current(),
      markInside: () => markRef.current(),
      openView: key =>
        setStack(current =>
          current.includes(key) ? current : [...current, key],
        ),
      closeView: key =>
        setStack(current =>
          current.includes(key)
            ? current.slice(0, current.indexOf(key))
            : current,
        ),
      isViewOpen: key => stack.includes(key),
      publishView: (key, entry) => {
        entries.current.set(key, entry);
        listeners.current.get(key)?.forEach(listener => listener());
      },
      claimFirst: node => {
        if (first.current === null && node !== null) {
          first.current = node;
        }
      },
    }),
    [surface, density, canFlyOut, stack],
  );

  if (escapeRef) {
    escapeRef.current = () => {
      const top = stackRef.current[stackRef.current.length - 1];
      if (top !== undefined) {
        setStack(current => current.slice(0, -1));
      } else {
        closeRef.current();
      }
    };
  }
  const reportTitle = React.useContext(SheetTitleReportContext);
  useAccessibilityFocus(
    () => first.current,
    focusOnOpen && reportTitle === null,
  );

  const subscribe = React.useCallback((key: string, listener: Listener) => {
    const set = listeners.current.get(key) ?? new Set<Listener>();
    set.add(listener);
    listeners.current.set(key, set);
    return () => {
      set.delete(listener);
    };
  }, []);

  // Only the active level reports its rows' height (the panel's layout is the active level's: hidden levels are
  // display none), so what the panel draws besides the rows is measured on one level and the rows' cap settles.
  const rows = (
    content: React.ReactNode,
    label: string,
    testID: string | undefined,
    isActive: boolean,
  ) => {
    const menu = (
      <View
        accessibilityRole="menu"
        accessibilityLabel={label}
        style={drawn ? drawn.s.rows : s.rows}
        {...(testID !== undefined ? {testID} : null)}>
        <CheckColumn content={content}>{content}</CheckColumn>
      </View>
    );
    return surface === 'popover' ? (
      <HuggingScroll
        testID={testID}
        maxHeight={rowsMaxHeight}
        fadeColor={
          StyleSheet.flatten(
            drawn ? drawn.s.surface : popoverStyles.surface.box,
          )?.backgroundColor
        }
        {...(isActive && onRowsHeight !== undefined
          ? {onHeight: onRowsHeight}
          : null)}>
        {menu}
      </HuggingScroll>
    ) : (
      menu
    );
  };
  // In a sheet that leaves its name to the menu (internal/sheetTitle), the root title is reported as the sheet's first
  // focus, and the first row is not focused on open (VoiceOver opens on the title heading, then swipes into the rows).
  const heading = (words: string, isRoot = false) =>
    surface === 'sheet' ? (
      <RNText
        ref={
          isRoot && reportTitle !== null
            ? (reportTitle as unknown as React.Ref<
                React.ComponentRef<typeof RNText>
              >)
            : undefined
        }
        accessibilityRole="header"
        style={s.sheetTitle}
        {...textRamp('label')}>
        {words}
      </RNText>
    ) : null;

  // A drawn panel (UIMenu, Material 3) has no side padding: its header and footer get the rows' inset.
  const outside = (node: React.ReactNode) =>
    node == null || node === false || !drawn ? (
      node
    ) : (
      <View style={drawn.s.outsideRows}>{node}</View>
    );
  const top = stack.length;
  return (
    <MenuContext.Provider value={context}>
      <Level
        level={0}
        isActive={top === 0}
        testID={menuTestID !== undefined ? `${menuTestID}-level-0` : undefined}>
        {heading(title, true)}
        {byline !== undefined && byline !== '' ? (
          // The menu's title (UIMenu's `title`: a small secondary line above the rows, read as a heading).
          <RNText
            accessibilityRole="header"
            style={drawn ? drawn.s.sectionTitle : groupStyles.title}
            {...textRamp('supporting')}
            {...(menuTestID !== undefined
              ? {testID: `${menuTestID}-title`}
              : null)}>
            {byline}
          </RNText>
        ) : null}
        {outside(header)}
        {rows(children, title, menuTestID, top === 0)}
        {outside(footer)}
      </Level>
      {stack.map((key, index) => (
        <Level
          key={key}
          level={index + 1}
          isActive={index + 1 === top}
          testID={
            menuTestID !== undefined
              ? `${menuTestID}-level-${index + 1}`
              : undefined
          }>
          <PublishedView
            viewKey={key}
            subscribe={subscribe}
            entries={entries.current}>
            {entry => (
              <>
                {heading(entry.title)}
                <BackRow
                  label={formatMessage(strings.backTo, {
                    label:
                      index === 0
                        ? title
                        : (entries.current.get(stack[index - 1] ?? '')?.title ??
                          title),
                  })}
                  onBack={() => context.closeView(key)}
                />
                {outside(entry.header)}
                {rows(
                  entry.content,
                  entry.title,
                  menuTestID !== undefined
                    ? `${menuTestID}-${index + 1}`
                    : undefined,
                  index + 1 === top,
                )}
                {outside(entry.footer)}
              </>
            )}
          </PublishedView>
        </Level>
      ))}
    </MenuContext.Provider>
  );
}

function Level({
  level,
  isActive,
  testID,
  children,
}: {
  level: number;
  isActive: boolean;
  testID: string | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useDropdownMenuStyles();
  const value = React.useMemo(() => ({level, isActive}), [level, isActive]);
  return (
    <View
      {...(testID !== undefined ? {testID} : null)}
      style={isActive ? s.level : s.hiddenLevel}
      {...(isActive
        ? null
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          })}>
      <MenuLevelContext.Provider value={value}>
        {children}
      </MenuLevelContext.Provider>
    </View>
  );
}

/**
 * The rows' scroll view height when the rows overflow `cap`: whole rows plus about half of the next (native iOS ends a
 * scrolling menu's first view part-way through a row, so more rows read as below). `rows` are the laid-out rows' frames
 * (y from the top of the rows, height). Returns `cap` when the rows fit, when no row fits, or without frames.
 */
export function snapRowsCap(
  cap: number,
  contentHeight: number,
  rows: ReadonlyArray<{readonly y: number; readonly height: number}>,
): number {
  if (contentHeight <= cap || rows.length === 0) {
    return cap;
  }
  const sorted = [...rows].sort((a, b) => a.y - b.y);
  let snapped: number | null = null;
  for (const row of sorted) {
    const halfway = row.y + row.height / 2;
    if (halfway > cap) {
      break;
    }
    if (row.y > 0) {
      snapped = halfway;
    }
  }
  return snapped ?? cap;
}

/** The fade's bands over the bottom rows (alpha of the surface fill, top to bottom) and each band's height. */
const FADE_BANDS = [0.2, 0.45, 0.7, 0.9] as const;
const FADE_BAND_HEIGHT = 6;
/** The fade thins to clear over its own height as the rows reach their end (internal/scroll/scrollEndFade). */
const FADE_HEIGHT = FADE_BANDS.length * FADE_BAND_HEIGHT;

/**
 * The anchored rows' scroll view, as tall as its rows up to `maxHeight`. On the iOS simulator a ScrollView with only a
 * maxHeight was laid out at the full cap inside the absolutely placed surface (four rows in a 300 dp panel), with or
 * without flexGrow 0; so the content height it reports sets its height once known (the surface is invisible until it
 * has measured itself, so the first, capped layout is not seen). When the rows are taller than `maxHeight` (the largest
 * text sizes, a long menu) the panel scrolls, and its scroll indicator flashes once the overflow is known (as a UIKit
 * scroll view shows it can scroll), so the rows below the fold read as reachable rather than missing; the indicator
 * stays on while it scrolls, and the bottom edge fades into the surface fill while rows remain below, thinning natively
 * over the fade's own height as the rows reach their end (no JavaScript or render while scrolling). `onHeight` reports
 * its height (the menu sizes the rows' room from it).
 */
function HuggingScroll({
  testID,
  maxHeight,
  fadeColor,
  onHeight,
  children,
}: {
  testID: string | undefined;
  maxHeight: number | undefined;
  fadeColor?: ColorValue | undefined;
  onHeight?: ((height: number) => void) | undefined;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useDropdownMenuStyles();
  const [contentHeight, setContentHeight] = React.useState<number | null>(null);
  // The rows' frames (reported by each row under its id): when the rows overflow, the view ends part-way through a row.
  const [rowFrames, setRowFrames] = React.useState<
    ReadonlyMap<number, {readonly y: number; readonly height: number}>
  >(new Map());
  const reportRow = React.useCallback<MenuRowFrameReport>((id, frame) => {
    setRowFrames(previous => {
      const old = previous.get(id);
      if (frame === null) {
        if (old === undefined) {
          return previous;
        }
        const next = new Map(previous);
        next.delete(id);
        return next;
      }
      return old !== undefined &&
        old.y === frame.y &&
        old.height === frame.height
        ? previous
        : new Map(previous).set(id, frame);
    });
  }, []);
  const overflows =
    contentHeight !== null &&
    maxHeight !== undefined &&
    contentHeight > maxHeight;
  const cap = overflows
    ? snapRowsCap(maxHeight, contentHeight, [...rowFrames.values()])
    : maxHeight;
  const height =
    contentHeight !== null
      ? cap !== undefined
        ? Math.min(contentHeight, cap)
        : contentHeight
      : null;
  const scroll = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  React.useEffect(() => {
    if (!overflows) {
      return undefined;
    }
    // After the panel's own appear motion has started, so the flash is seen on the placed panel.
    const timer = setTimeout(
      () =>
        (
          scroll.current as unknown as {
            flashScrollIndicators?: () => void;
          } | null
        )?.flashScrollIndicators?.(),
      250,
    );
    return () => clearTimeout(timer);
  }, [overflows]);
  const reportHeight = React.useRef(onHeight);
  reportHeight.current = onHeight;
  const reports = onHeight !== undefined;
  // Again when this level becomes the active one (its height may not change on that switch).
  React.useEffect(() => {
    if (height !== null && reports) {
      reportHeight.current?.(height);
    }
  }, [height, reports]);
  // The static cue at rest: while rows remain below the fold, the bottom edge fades into the surface fill (the flash
  // alone is over before a person looks). Only for a fill the fade can thin (a token hex). Its opacity follows the
  // offset natively: full while rows remain below, clear at the end.
  const canFade =
    typeof fadeColor === 'string' &&
    translucentFill(fadeColor, 0.5) !== fadeColor;
  const fades = overflows && canFade;
  const endFade = useScrollEndFade(
    contentHeight !== null && height !== null ? contentHeight - height : 0,
    FADE_HEIGHT,
    scroll,
  );
  const fadeStyle = React.useMemo(
    () => [hugging.fade, endFade.style],
    [endFade.style],
  );
  return (
    <View>
      <ScrollView
        ref={endFade.ref}
        {...KEYBOARD_PERSIST_TAPS}
        scrollEnabled={overflows || contentHeight === null}
        showsVerticalScrollIndicator
        persistentScrollbar={overflows}
        {...(testID !== undefined ? {testID: `${testID}-scroll`} : null)}
        style={[
          s.rowsScroll,
          cap !== undefined ? {maxHeight: cap} : null,
          height !== null ? {height} : null,
        ]}
        contentContainerStyle={s.rowsContent}
        bounces={false}
        scrollEventThrottle={endFade.scrollEventThrottle}
        onContentSizeChange={(_width, next) =>
          setContentHeight(previous => (previous === next ? previous : next))
        }>
        <MenuRowLayoutContext.Provider value={reportRow}>
          {children}
        </MenuRowLayoutContext.Provider>
      </ScrollView>
      {fades ? (
        <Animated.View
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={fadeStyle}
          {...(testID !== undefined ? {testID: `${testID}-fade`} : null)}>
          {FADE_BANDS.map(alpha => (
            <View
              key={alpha}
              style={{
                height: FADE_BAND_HEIGHT,
                backgroundColor: translucentFill(fadeColor as string, alpha),
              }}
            />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const hugging = StyleSheet.create({
  fade: {position: 'absolute', left: 0, right: 0, bottom: 0},
});

/** Tells the rows of one view whether any of them is checkable (a platform look then reserves a check column). */
function CheckColumn({
  content,
  children,
}: {
  content: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  const level = React.useContext(MenuLevelContext);
  const reservesCheck = hasCheckableRows(content);
  const value = React.useMemo(
    () => ({...level, reservesCheck}),
    [level, reservesCheck],
  );
  return (
    <MenuLevelContext.Provider value={value}>
      {children}
    </MenuLevelContext.Provider>
  );
}

/** The current rows a DropdownMenuSubMenu published for its view (re-rendered each time it publishes). */
function PublishedView({
  viewKey,
  subscribe,
  entries,
  children,
}: {
  viewKey: string;
  subscribe: (key: string, listener: Listener) => () => void;
  entries: Map<string, MenuViewEntry>;
  children: (entry: MenuViewEntry) => React.ReactNode;
}): React.JSX.Element | null {
  const [, setTick] = React.useState(0);
  React.useEffect(
    () => subscribe(viewKey, () => setTick(tick => tick + 1)),
    [subscribe, viewKey],
  );
  const entry = entries.get(viewKey);
  return entry ? <>{children(entry)}</> : null;
}

/** "Back to <parent>": leads a drilled-in view and takes screen-reader focus when the view opens. */
function BackRow({
  label,
  onBack,
}: {
  label: string;
  onBack: () => void;
}): React.JSX.Element {
  const ref = React.useRef<HostInstance>(null);
  useAccessibilityFocus(ref, true);
  return (
    <MenuRow
      part="DropdownMenuSubMenu"
      label={label}
      icon="chevronLeft"
      isDisabled={false}
      onActivate={onBack}
      base={{}}
      rowRef={ref}
    />
  );
}
