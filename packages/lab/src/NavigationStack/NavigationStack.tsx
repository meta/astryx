// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file NavigationStack.tsx
 * @input React and StyleX. Core's compositor animator and UIKit tables come
 *   from Core's internal touch entry and navigationMotion.ts. The math is in
 *   navigationTransition.ts, and the back swipes in NavigationStackTouch.ts.
 *   Each screen scrolls through Core's useScrollableArea, under Lab's scroll
 *   edge effect (internal/useScrollEdgeEffect.ts).
 * @output Exports NavigationStack, a push/pop navigator with UIKit's
 *   transitions and back gestures. NavigationScreen is one screen: its bar
 *   title, back title, end content and content. useNavigationStack pushes,
 *   pops and pops to the root from inside a screen.
 * @position Lab component (packages/lab/src/NavigationStack). It is the
 *   phone presentation of drill-down navigation, UINavigationController's
 *   counterpart.
 *
 * SYNC: When modified, update NavigationStack.doc.mjs,
 * NavigationStack.test.tsx and
 * __tests__/NavigationStack.interaction.browser.spec.ts.
 */

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
  type ReactElement,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {
  focusForLastInput,
  isCoarsePointer,
  isFocusLost,
  isRtlElement,
  resolveMotion,
  solveSpring,
  toSpring,
  useInteractionModalityTracking,
  useTouchPresentation,
  type MotionEngine,
  type SpringDescription,
} from '@astryxdesign/core/internal/touch';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {useTranslator} from '@astryxdesign/core/i18n';
import {useAnnounce, useScrollableArea} from '@astryxdesign/core/hooks';
import {focusOutlineStyles} from '@astryxdesign/core/utils';
import {Icon} from '@astryxdesign/core/Icon';
import {
  colorVars,
  focusVars,
  fontWeightVars,
  spacingVars,
  textSizeVars,
  typeScaleVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {
  layerVelocities,
  layersAt,
  progressFromScreen,
  programmaticVelocity,
} from './navigationTransition';
import {useBackSwipes, type BackSwipeStack} from './NavigationStackTouch';
import {bars, navigation, springs} from './navigationMotion';
import {useMotionEngine} from '../internal/useMotionEngine';
import {useScrollEdgeEffect} from '../internal/useScrollEdgeEffect';

// =============================================================================
// Types
// =============================================================================

export interface NavigationScreenProps {
  /** The screen's title, shown in the bar and read first on arrival. */
  title: string;
  /**
   * What the back button reads on the screen pushed on top of this one.
   * Defaults to this screen's `title`.
   */
  backTitle?: string;
  /** Content at the end of the bar while this screen is on top. */
  endContent?: ReactNode;
  /**
   * Rich content for the bar's title area. `title` still names the screen
   * and Back's label.
   */
  titleContent?: ReactNode;
  /**
   * How the title shows: in the bar (`inline`), or `large` above the
   * content. A large title scrolls with the content, as iOS's large titles
   * do. It hands over to the bar's title once it has scrolled under the bar.
   * @default 'inline'
   */
  titleDisplayMode?: 'large' | 'inline';
  /**
   * Which scroller scrolls the screen: the stack's (`screen`), or one the
   * content brings (`content`). With `content`, the content fills the
   * card's box under the bar and names its scroller with
   * useNavigationScroller. Its title shows inline.
   * @default 'screen'
   */
  scroll?: 'screen' | 'content';
  /**
   * Whether the screen draws no bar and keeps its own header, as UIKit's
   * `navigationBarHidden`. A push from it brings the next screen's bar in
   * with the push; a pop back takes it out.
   * @default false
   */
  isBarHidden?: boolean;
  /**
   * With `isBarHidden`, the element a change focuses where it would focus the
   * hidden title, such as the first control of the screen's own header. A
   * push that focuses it announces `title` once. A ref with no element falls
   * back to the hidden title.
   */
  titleFocusRef?: {readonly current: HTMLElement | null};
  /** The screen's content; it scrolls on its own. */
  children?: ReactNode;
}

/** How one change moves: UIKit's motion, or a cut with none. */
export type NavigationTransition = 'default' | 'cut';

/**
 * An element in the screen a change puts on top, or a ref that screen fills
 * by the time the change lands.
 */
export type NavigationFocusTarget =
  HTMLElement | {readonly current: HTMLElement | null};

/** Options of one push, pop or popToRoot. */
export interface NavigationChangeOptions {
  /**
   * `'cut'` lands the change in the commit that makes it, with no travel,
   * dimming or fade.
   * @default 'default'
   */
  transition?: NavigationTransition;
  /**
   * Where focus goes once the change lands: the new top screen's title,
   * nowhere new (`keep`), so a control the caller focused keeps it, or an
   * element in the new top screen. A push that focuses an element announces
   * the screen's `title` once. An element outside the new top screen falls
   * back to the default.
   * @default 'title'
   */
  focus?: 'title' | 'keep' | NavigationFocusTarget;
}

/**
 * Where a mounted screen is: on view (`top`), painted under it (`covered`),
 * deeper or retained (`hidden`), or rendered before its push (`prepared`).
 */
export type NavigationScreenState = 'top' | 'covered' | 'hidden' | 'prepared';

/**
 * What started a change: the bar's back button, a back swipe from the
 * leading edge or from the content, a call to the stack's API (`push`,
 * `pop`, `popToRoot`, or a `useNavigationLink` activation), or the app
 * setting `path` directly.
 */
export type NavigationTransitionCause =
  'back-button' | 'edge-swipe' | 'content-swipe' | 'api' | 'path';

/** One phase of a change, as `onTransition` reports it. */
export interface NavigationTransitionEvent {
  /**
   * `start` and `settle` bound a push or a pop. A back swipe reports
   * `swipe-begin` as the finger takes the screen, then `swipe-cancel` when
   * the screen springs back, or `swipe-commit` just before its pop's `start`.
   * A change that a later change interrupts reports no `settle`; the later
   * change's `settle` follows.
   */
  phase: 'start' | 'settle' | 'swipe-begin' | 'swipe-cancel' | 'swipe-commit';
  /** Whether the change pushes or pops; a back swipe pops. */
  kind: 'push' | 'pop';
  cause: NavigationTransitionCause;
  /** A cut: the change starts and settles in one commit. */
  isCut: boolean;
  /** How many screens are pushed on the root once the change lands. */
  depth: number;
}

/**
 * Prototype only, for filming when a change flips `inert`; not part of the
 * stack's contract. `'commit'` flips in React's commits, as the stack ships.
 * `'first-task'` and `'settle'` guard the screens from the change's first
 * commit, then run all of the change's flips in one task: the first task
 * after the first moved frame, or the settle.
 */
export type NavigationFlipTiming = 'commit' | 'first-task' | 'settle';

/** Prototype only: one moment of a change on the page clock, in ms. */
export type NavigationTraceEvent =
  | {type: 'commit'; at: number; layoutMs: number; kind: 'push' | 'pop'}
  | {type: 'first-frame'; at: number; travel: number}
  | {
      type: 'flip';
      at: number;
      end: number;
      screens: ReadonlyArray<{key: string; inert: boolean}>;
    }
  | {type: 'looks-done'; at: number; startedAt: number; offsetMs: number}
  | {type: 'guard-off'; at: number}
  | {type: 'settle'; at: number}
  | {type: 'focus'; at: number; target: 'region' | 'screen'}
  | {type: 'visually-done'; at: number};

export interface NavigationStackProps<T> {
  /** The root screen: a NavigationScreen. */
  root: ReactElement<NavigationScreenProps>;
  /** The entries pushed on the root, bottom first. Controlled. */
  path: ReadonlyArray<T>;
  /** Called with the new path when a push, pop or back swipe changes it. */
  onPathChange: (path: T[]) => void;
  /** Renders an entry's screen: a NavigationScreen. */
  renderScreen: (
    entry: T,
    index: number,
  ) => ReactElement<NavigationScreenProps>;
  /**
   * A stable key per entry, so a screen keeps its state while it moves down
   * the stack. Defaults to the entry's position.
   */
  getKey?: (entry: T, index: number) => string | number;
  /** Whether the back swipe pops. @default true */
  isInteractivePopEnabled?: boolean;
  /**
   * How many popped screens stay mounted, hidden, with their state and
   * scroll: 0 to 4. The least recently popped leaves first. Needs `getKey`.
   * @default 0
   */
  retainPopped?: number;
  /**
   * How a path change the app makes directly moves. `'cut'` lands it in the
   * render that changes `path`, as a change's `transition: 'cut'` does.
   * @default 'default'
   */
  pathTransition?: 'default' | 'cut';
  /**
   * Called at each phase of a change: its start and settle, and a back
   * swipe's begin, cancel and commit, each with what caused it. It reports
   * values only.
   */
  onTransition?: (event: NavigationTransitionEvent) => void;
  /**
   * Prototype only: when a change flips its screens' `inert`.
   * @default 'commit'
   */
  flipTiming?: NavigationFlipTiming;
  /**
   * Prototype only: a retained or prepared screen's away style. `'as-is'`
   * hides it and turns off its hit testing. `'inert-only'` only hides it,
   * because `inert` already stops its hit testing.
   * @default 'as-is'
   */
  awayStyle?: 'as-is' | 'inert-only';
  /** Prototype only: reports each moment of a change. */
  onTrace?: (event: NavigationTraceEvent) => void;
  /**
   * Prototype only: every spring a change starts runs k times slower, with
   * the same damping ratio and its starting velocity divided by k, so the
   * motion is its own curve stretched in time.
   * @default 1
   */
  motionTimeScale?: number;
  /**
   * Prototype only: how a change of the top entry at the same depth lands.
   * `'in-place'` shows the new top at once, as the stack ships; `'push'`
   * moves it in as one push over the old top, which leaves once it settles.
   * @default 'in-place'
   */
  replaceMotion?: 'in-place' | 'push';
  /**
   * Prototype only: `'insets'` keeps the bar and its controls clear of the
   * top safe-area inset and of the side insets, for a home-screen web app
   * with `viewport-fit=cover`.
   * @default 'none'
   */
  barSafeArea?: 'none' | 'insets';
  /**
   * Prototype only: what of a clear bar takes taps. `'box'` is the whole
   * bar, as the stack ships; `'controls'` is its controls and title, so a
   * tap where the bar paints nothing reaches the content under it. A bar
   * that paints its surface (under a mouse) takes taps either way.
   * @default 'box'
   */
  barHits?: 'box' | 'controls';
  /** Accessible name of the navigator region. */
  label?: string;
  'data-testid'?: string;
}

export interface NavigationStackApi<T = unknown> {
  /**
   * Pushes an entry. The control that started it (the click or key press
   * being handled, or `options.source`) gets focus back when its screen pops.
   */
  push: (
    entry: T,
    options?: {source?: Element | null} & NavigationChangeOptions,
  ) => void;
  /** Pops the top screen; nothing at the root. */
  pop: (options?: NavigationChangeOptions) => void;
  /** Pops back to the root. */
  popToRoot: (options?: NavigationChangeOptions) => void;
  /** How many screens are pushed on the root. */
  depth: number;
  /** Unmounts an entry's retained or prepared screen. */
  evict: (entry: T) => void;
  /** Renders an entry's screen before its push, hidden. One at a time. */
  prepare: (entry: T) => void;
  /** Unmounts the prepared screen. */
  drop: () => void;
}

// =============================================================================
// Context
// =============================================================================

const NavigationStackContext = createContext<NavigationStackApi | null>(null);

const NavigationScreenContext = createContext<NavigationScreenState>('top');

/** What a screen whose content owns its scroller reads. */
export interface NavigationScroller {
  /** Attach to the content's scroller: the bar's edge effect reads it. */
  ref: (element: HTMLElement | null) => void;
  /** How far the bar overlays the top of the content's box, in px. */
  barInset: number;
  /**
   * Spread on an empty element at the top of the scroller's content: it
   * switches the bar's edge effect.
   */
  sentinelProps?: Record<string, unknown>;
}

const NavigationScrollerContext = createContext<NavigationScroller | null>(
  null,
);

/**
 * The scroller hook of a screen with `scroll: 'content'`: the ref its
 * scroller takes and the bar's inset. Elsewhere it names nothing.
 */
export function useNavigationScroller(): NavigationScroller {
  return useContext(NavigationScrollerContext) ?? NO_SCROLLER;
}

const NO_SCROLLER: NavigationScroller = {ref: () => {}, barInset: 0};

/**
 * The state of the screen that renders this: `top`, `covered`, `hidden` or
 * `prepared`. Only the top screen runs document-level work.
 */
export function useNavigationScreen(): {state: NavigationScreenState} {
  return {state: useContext(NavigationScreenContext)};
}

/** The enclosing NavigationStack's push / pop / popToRoot. */
export function useNavigationStack<T = unknown>(): NavigationStackApi<T> {
  const api = useContext(NavigationStackContext);
  if (api == null) {
    throw new Error('useNavigationStack must be used inside a NavigationStack');
  }
  return api as NavigationStackApi<T>;
}

// =============================================================================
// Styles
// =============================================================================

const BAR_HEIGHT = 44;

const styles = stylex.create({
  stack: {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: colorVars['--color-background-body'],
  },
  // The bar overlays the screens, which scroll under it, as UIKit's content
  // extends under its bar.
  // The strip itself takes no hit tests: a top screen that hides the bar
  // keeps the taps on its own header. The bar's background, its layers and
  // the back button take them.
  bar: {
    position: 'absolute',
    top: 0,
    insetInline: 0,
    isolation: 'isolate',
    height: BAR_HEIGHT,
    zIndex: 1,
    pointerEvents: 'none',
  },
  // The bar's own background and hairline, under every screen's bar layer,
  // which paints its own background over it. iOS 26.2's bar paints neither:
  // under a finger the content shows through until the screen's scroll edge
  // effect veils it. The literal coarse-pointer key is the resolver's touch
  // constant. A mouse keeps both.
  barBackground: {
    position: 'absolute',
    inset: 0,
    zIndex: -2,
    pointerEvents: 'auto',
    backgroundColor: {
      default: colorVars['--color-background-surface'],
      '@media (pointer: coarse)': 'transparent',
    },
    borderBottomWidth: {
      default: 1,
      '@media (pointer: coarse)': 0,
    },
    borderBottomStyle: 'solid',
    borderBottomColor: colorVars['--color-border'],
  },
  // Each screen's bar moves with its screen, as UIKit's per-screen bar copy
  // does. Under a mouse it has an opaque background of its own
  // (barLayerBackground), so the incoming one covers the outgoing title.
  // Under a finger the bars are clear, so barClip cuts the covered bar at the
  // top card's leading edge.
  barLayer: {
    position: 'absolute',
    inset: 0,
    // Below the back button: WebKit does not promote the static siblings a
    // moving layer crosses, so the moving one goes underneath.
    zIndex: -1,
    pointerEvents: 'auto',
  },
  // The box that cuts the bar, moved by the stack. The row inside it moves
  // back by as much, so only the cut moves.
  barClip: {
    position: 'absolute',
    inset: 0,
    overflow: 'hidden',
  },
  barRow: {
    position: 'absolute',
    inset: 0,
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    paddingInline: spacingVars['--spacing-4'],
  },
  // A layer's background, above the bar's hairline. It is clear under a
  // finger, as the bar's own background.
  barLayerBackground: {
    position: 'absolute',
    insetInline: 0,
    top: 0,
    bottom: 1,
    zIndex: -1,
    backgroundColor: {
      default: colorVars['--color-background-surface'],
      '@media (pointer: coarse)': 'transparent',
    },
  },
  // The one back button: it stays put while the bars move under it.
  backControl: {
    position: 'absolute',
    insetInlineStart: spacingVars['--spacing-4'],
    top: 0,
    pointerEvents: 'auto',
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
  },
  barLayerCovered: {
    pointerEvents: 'none',
  },
  // Prototype only (barHits 'controls'): a clear bar takes no taps where it
  // paints nothing, and its title and controls still take them. A mouse
  // keeps the painted bar taking them.
  barHitsControlsOnly: {
    pointerEvents: {
      default: 'auto',
      '@media (pointer: coarse)': 'none',
    },
  },
  barHitsControl: {
    pointerEvents: 'auto',
  },
  barHitsContents: {
    display: 'contents',
    pointerEvents: 'auto',
  },
  // Prototype only (barSafeArea 'insets'): the bar and its controls keep
  // clear of the top inset and, in landscape, of the side insets, which iOS
  // gives as one width on both sides.
  barSafe: {
    height: `calc(${BAR_HEIGHT}px + env(safe-area-inset-top))`,
  },
  barRowSafe: {
    top: 'env(safe-area-inset-top)',
    paddingInline: `calc(${spacingVars['--spacing-4']} + max(env(safe-area-inset-left), env(safe-area-inset-right)))`,
  },
  backControlSafe: {
    top: 'env(safe-area-inset-top)',
    insetInlineStart: `calc(${spacingVars['--spacing-4']} + max(env(safe-area-inset-left), env(safe-area-inset-right)))`,
  },
  scrollerSafe: {
    paddingTop: `calc(${BAR_HEIGHT}px + env(safe-area-inset-top))`,
    scrollPaddingTop: `calc(${BAR_HEIGHT}px + env(safe-area-inset-top))`,
  },
  barStart: {
    display: 'flex',
    justifyContent: 'flex-start',
    minWidth: 0,
  },
  barTitle: {
    margin: 0,
    minWidth: 0,
    fontSize: textSizeVars['--font-size-lg'],
    fontWeight: fontWeightVars['--font-weight-semibold'],
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  largeTitle: {
    margin: 0,
    paddingInline: spacingVars['--spacing-4'],
    paddingTop: spacingVars['--spacing-1'],
    paddingBottom: spacingVars['--spacing-2'],
    fontSize: textSizeVars['--font-size-4xl'],
    fontWeight: fontWeightVars['--font-weight-bold'],
    lineHeight: typeScaleVars['--text-display-2-leading'],
    // The scroller clips the sides: the ring draws inside the title.
    outlineOffset: {
      default: 0,
      ':focus-visible': `calc(-1 * ${focusVars['--focus-outline-width']})`,
    },
  },
  barEnd: {
    display: 'flex',
    justifyContent: 'flex-end',
    minWidth: 0,
  },
  // iOS 26: a 44 pt circle holding only the chevron; the previous title
  // is its accessible name, not a label.
  back: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    padding: 0,
    borderRadius: '50%',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    backgroundColor: colorVars['--color-background-surface'],
    color: colorVars['--color-text-accent'],
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  backIcon: {
    transform: {
      default: null,
      ':is([dir="rtl"] *)': 'scaleX(-1)',
    },
  },
  // The cards' own stacking context, under the bar: no screen's content, and
  // no card's layer, paints over the bar.
  cards: {
    position: 'absolute',
    inset: 0,
    isolation: 'isolate',
    zIndex: 0,
  },
  // Each card is a stacking context at rest, as a transform makes it during a
  // transition. So screen content with any z-index stays under the bar.
  card: {
    position: 'absolute',
    inset: 0,
    isolation: 'isolate',
    overflow: 'hidden',
    backgroundColor: colorVars['--color-background-body'],
  },
  scroller: {
    position: 'absolute',
    inset: 0,
    boxSizing: 'border-box',
    paddingTop: BAR_HEIGHT,
    scrollPaddingTop: BAR_HEIGHT,
    // The screen scrolls vertically; a sideways drag is the back swipe's. A
    // horizontal scroller inside the content is its own scroll container
    // and keeps its native sideways scrolling.
    touchAction: 'pan-y pinch-zoom',
    // The card clips anything outside the scroller: the ring draws inside it.
    outlineOffset: {
      default: 0,
      ':focus-visible': `calc(-1 * ${focusVars['--focus-outline-width']})`,
    },
  },
  // A covered screen deeper than the one under the top skips its layout.
  cardHidden: {
    contentVisibility: 'hidden',
  },
  // A screen with no bar: its content starts at the card's top.
  scrollerNoBar: {
    paddingTop: 0,
    scrollPaddingTop: 0,
  },
  // The title of a screen with no bar, for assistive technology only.
  hiddenTitle: {
    position: 'absolute',
    width: 1,
    height: 1,
    margin: -1,
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  },
  // A screen whose content owns its scroller: a definite box under the bar.
  contentBox: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  // A retained or prepared screen: no paint and no hit testing, whatever its
  // place in the DOM. It stays laid out, so it shows again with no style or
  // layout work.
  cardAway: {
    visibility: 'hidden',
    pointerEvents: 'none',
  },
  // Prototype only: the away style with no hit-testing toggle of its own.
  cardAwayInertOnly: {
    visibility: 'hidden',
  },
  // Prototype only: the layer that keeps input off the screens while a
  // change runs, until their `inert` flips.
  guard: {
    position: 'absolute',
    inset: 0,
    zIndex: 1000,
  },
  // The scroll edge sentinel stays at its static position, just above the
  // content. The scroller is its containing block, so it scrolls with the
  // content with no positioned wrapper. On an inline screen it sits outside
  // the content, so the screen's first element keeps :first-child.
  edgeSentinelStatic: {
    insetBlockStart: 'auto',
    insetInlineStart: 'auto',
  },
  // On a large-title screen the sentinel follows the large title in the
  // content and ends where the title ends. So the veil comes on as the bar's
  // title takes over. iOS's veil leaves out an expanded large title. The
  // margin is the sentinel's 10px height.
  edgeSentinelAfterLargeTitle: {
    insetBlockStart: 'auto',
    insetInlineStart: 'auto',
    marginBlockStart: -10,
  },
  dim: {
    position: 'absolute',
    inset: 0,
    opacity: 0,
    pointerEvents: 'none',
  },
  // A bar's dimming ends above the bar's hairline, as its background does:
  // the covered bar would otherwise darken the hairline under it.
  barDim: {
    bottom: 1,
  },
});

// The dimming's black is the UIKit table's alpha, a runtime value StyleX
// cannot read at compile time.
const dynamicStyles = stylex.create({
  layer: (zIndex: number) => ({zIndex}),
  dimColor: (alpha: number) => ({
    // eslint-disable-next-line @astryx/no-raw-color -- UIKit's parallax dimming is black at the table's measured alpha in every appearance; it is not a theme colour
    backgroundColor: `rgba(0, 0, 0, ${alpha})`,
  }),
});

// =============================================================================
// Layers
// =============================================================================

/**
 * One screen's animated layers: its card and the dimming over it, and its
 * bar with the same dimming. The bar moves with the card, title and end
 * content included.
 */
interface ScreenLayers {
  card: MotionEngine;
  dim: MotionEngine;
  bar: MotionEngine;
  barDim: MotionEngine;
  /**
   * The bar's clip box and the row inside it, moved apart: the row moves by
   * the opposite of the box. Under a finger the box's edge cuts a covered
   * bar at the top card's leading edge, and the row holds still. Identity
   * everywhere else.
   */
  barClip: MotionEngine;
  barClipContent: MotionEngine;
  titleElement: HTMLElement | null;
  /** The large title above the content, for `titleDisplayMode="large"`. */
  largeTitleElement: HTMLElement | null;
  /** The bar title's text, hidden while the large title shows. */
  titleText: MotionEngine;
}

type Registry = Map<string, Partial<ScreenLayers>>;

interface ScreenModel {
  key: string;
  element: ReactElement<NavigationScreenProps>;
  /** The control that pushed this screen; focus returns to it on the pop. */
  source: Element | null;
}

function CardLayer({
  model,
  registry,
  state,
  layer,
  onPath,
  isTop,
  isCovered,
  isHidden,
  stackOwnsInert,
  awayStyle,
  barSafeArea,
  onLargeTitleCollapse,
}: {
  model: ScreenModel;
  registry: Registry;
  state: NavigationScreenState;
  layer: number;
  /** Whether the screen is on the path (else retained or prepared). */
  onPath: boolean;
  isTop: boolean;
  isCovered: boolean;
  isHidden: boolean;
  /** The stack flips this card's `inert` itself (a prototype flip timing). */
  stackOwnsInert: boolean;
  awayStyle: 'as-is' | 'inert-only';
  barSafeArea: 'none' | 'insets';
  onLargeTitleCollapse: (key: string, isCollapsed: boolean) => void;
}) {
  const props = model.element.props;
  const isContentScroll = props.scroll === 'content';
  const isBarHidden = props.isBarHidden === true;
  // With no bar, a visually hidden heading is the title the stack focuses.
  const hiddenTitleRef = useCallback(
    (title: HTMLHeadingElement | null) => {
      if (!isBarHidden) {
        return;
      }
      const entry = registry.get(model.key) ?? {};
      entry.titleElement = title;
      registry.set(model.key, entry);
    },
    [isBarHidden, registry, model.key],
  );
  const isLarge = props.titleDisplayMode === 'large' && !isContentScroll;
  // The content's own scroller, once it attaches (scroll: 'content').
  const [contentScroller, setContentScroller] = useState<HTMLElement | null>(
    null,
  );
  const contentScrollerRef = useMemo(
    () => ({current: contentScroller}),
    [contentScroller],
  );
  // The large title has collapsed once it has scrolled entirely under the
  // bar: the bar's own title takes over. The title reads the card's scroll
  // position from the moment it attaches. A card hidden two levels down
  // scrolls no more and keeps its last value. A title that detaches drops its
  // collapse. One that attaches reads the scroll position again.
  const largeTitleCallback = useCallback(
    (title: HTMLHeadingElement | null) => {
      const entry = registry.get(model.key) ?? {};
      entry.largeTitleElement = title;
      registry.set(model.key, entry);
      // The title is first in the scroll content, so a change of its height
      // reaches the scroll area's measure. The scroller holds that content.
      const scroller = title?.parentElement?.parentElement ?? null;
      if (title == null || scroller == null) {
        return undefined;
      }
      // The screen scrolls under the bar: the title has gone once its bottom
      // passes the bar's. A title with no layout has not scrolled away.
      const read = () =>
        onLargeTitleCollapse(
          model.key,
          title.offsetHeight > 0 &&
            scroller.scrollTop >=
              title.offsetTop + title.offsetHeight - BAR_HEIGHT,
        );
      read();
      scroller.addEventListener('scroll', read, {passive: true});
      // React runs this in place of a null call when the title detaches.
      return () => {
        scroller.removeEventListener('scroll', read);
        onLargeTitleCollapse(model.key, false);
        const current = registry.get(model.key);
        if (current?.largeTitleElement === title) {
          current.largeTitleElement = null;
        }
      };
    },
    [registry, model.key, onLargeTitleCollapse],
  );
  const card = useMotionEngine();
  const dim = useMotionEngine();
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  // iOS 26: each screen's scroll view carries its own edge effect, so a push
  // or a pop carries each screen's veil with its card. It switches on once
  // the content has moved 10px under the bar, which overlays the scroller.
  // The veil is half strength at the bar's bottom. A hidden screen, two or
  // more levels down, has no layout to measure, so it runs no effect. Once
  // revealed it measures and switches at once.
  const edge = useScrollEdgeEffect({
    enabled:
      !isHidden &&
      !isBarHidden &&
      (!isContentScroll || contentScroller != null),
    root: isContentScroll ? contentScrollerRef : scrollerRef,
    rootInset: BAR_HEIGHT,
    edge: `${BAR_HEIGHT}px`,
    sentinelXstyle: isLarge
      ? styles.edgeSentinelAfterLargeTitle
      : styles.edgeSentinelStatic,
    springs: bars.scrollEdgeEffect,
  });
  // A forward Tab into the scroller moves on to its first plain link or
  // button.
  const {getViewportProps, getContentProps} = useScrollableArea({
    axis: 'block',
    overscroll: 'contain',
    keyboardAccess: {owner: 'contentOrViewport', label: props.title},
  });
  // The screen's animators register as its card attaches. The callback is
  // stable: a new one each render would detach and reattach the animator,
  // and restart a running transition.
  const cardRef = useCallback(
    (element: HTMLDivElement | null) => {
      card.ref(element);
      const entry = registry.get(model.key) ?? {};
      entry.card = card.animator;
      entry.dim = dim.animator;
      registry.set(model.key, entry);
    },
    [card, registry, model.key, dim.animator],
  );
  const scroller = useMemo<NavigationScroller>(
    () => ({
      ref: setContentScroller,
      barInset: BAR_HEIGHT,
      sentinelProps: edge.sentinelProps as unknown as Record<string, unknown>,
    }),
    [edge.sentinelProps],
  );
  return (
    <div
      ref={cardRef}
      data-navigation-screen={model.key}
      data-navigation-top={isTop || undefined}
      inert={stackOwnsInert ? undefined : isCovered || undefined}
      data-navigation-screen-state={state}
      {...stylex.props(
        styles.card,
        dynamicStyles.layer(layer),
        isHidden && onPath && styles.cardHidden,
        !onPath &&
          (awayStyle === 'inert-only'
            ? styles.cardAwayInertOnly
            : styles.cardAway),
      )}>
      {isContentScroll ? (
        <div data-navigation-content-box {...stylex.props(styles.contentBox)}>
          <NavigationScrollerContext.Provider value={scroller}>
            <NavigationScreenContext.Provider value={state}>
              {props.children}
            </NavigationScreenContext.Provider>
          </NavigationScrollerContext.Provider>
        </div>
      ) : (
        <div
          {...getViewportProps<HTMLDivElement>({
            ref: scrollerRef,
            xstyle: [
              focusOutlineStyles.focusVisible,
              styles.scroller,
              barSafeArea === 'insets' && styles.scrollerSafe,
              isBarHidden && styles.scrollerNoBar,
            ],
          })}>
          {isBarHidden ? (
            <h2
              ref={hiddenTitleRef}
              tabIndex={-1}
              {...stylex.props(styles.hiddenTitle)}>
              {props.title}
            </h2>
          ) : null}
          {isLarge ? null : (
            <div {...edge.sentinelProps} data-navigation-scroll-edge-sentinel />
          )}
          <div {...getContentProps<HTMLDivElement>({})}>
            {isLarge ? (
              <>
                <h1
                  ref={largeTitleCallback}
                  tabIndex={-1}
                  {...stylex.props(
                    focusOutlineStyles.focusVisible,
                    styles.largeTitle,
                  )}>
                  {props.title}
                </h1>
                <div
                  {...edge.sentinelProps}
                  data-navigation-scroll-edge-sentinel
                />
              </>
            ) : null}
            <NavigationScreenContext.Provider value={state}>
              {props.children}
            </NavigationScreenContext.Provider>
          </div>
        </div>
      )}
      <div {...edge.layerProps} data-navigation-scroll-edge />
      <div
        ref={dim.ref}
        aria-hidden
        {...stylex.props(
          styles.dim,
          dynamicStyles.dimColor(navigation.dimmingAlpha),
        )}
      />
    </div>
  );
}

function BarLayer({
  model,
  registry,
  isCovered,
  stackOwnsInert,
  isLargeTitleShown,
  barSafeArea,
  barHits,
}: {
  model: ScreenModel;
  registry: Registry;
  isCovered: boolean;
  /** The stack flips this bar's `inert` itself (a prototype flip timing). */
  stackOwnsInert: boolean;
  isLargeTitleShown: boolean;
  barSafeArea: 'none' | 'insets';
  barHits: 'box' | 'controls';
}) {
  const bar = useMotionEngine();
  const barDim = useMotionEngine();
  const clip = useMotionEngine();
  const clipContent = useMotionEngine();
  // The bar's animators register with it as it attaches. Stable, as the
  // card's: a new callback would detach and reattach the animator.
  const barRef = useCallback(
    (element: HTMLDivElement | null) => {
      bar.ref(element);
      const entry = registry.get(model.key) ?? {};
      entry.bar = bar.animator;
      entry.barDim = barDim.animator;
      entry.barClip = clip.animator;
      entry.barClipContent = clipContent.animator;
      registry.set(model.key, entry);
    },
    [
      bar,
      registry,
      model.key,
      barDim.animator,
      clip.animator,
      clipContent.animator,
    ],
  );
  const titleText = useMotionEngine();
  const wasShownRef = useRef<boolean | null>(null);
  // The bar's title hides while the screen's large title shows, and fades in
  // once the large title has scrolled under the bar. This drives the title's
  // compositor animator, the system it syncs.
  useLayoutEffect(() => {
    const target = {
      opacity: isLargeTitleShown ? 0 : 1,
      y: isLargeTitleShown ? navigation.inlineTitleRise : 0,
    };
    if (wasShownRef.current == null) {
      // First layout: the title is in place at once.
      titleText.animator.set(target);
    } else if (wasShownRef.current !== isLargeTitleShown) {
      titleText.animator.animate(target, {
        spring: springs.navigationBarElements,
      });
    }
    wasShownRef.current = isLargeTitleShown;
  }, [titleText.animator, isLargeTitleShown]);
  // The title is one element (its heading role): the stack focuses it, and
  // the animator rises and fades it. Both register as the title attaches.
  const titleRefs = useCallback(
    (element: HTMLHeadingElement | null) => {
      const entry = registry.get(model.key) ?? {};
      entry.titleElement = element;
      entry.titleText = titleText.animator;
      registry.set(model.key, entry);
      titleText.ref(element);
    },
    [registry, model.key, titleText],
  );
  const props = model.element.props;
  return (
    <div
      ref={barRef}
      data-navigation-bar={model.key}
      inert={stackOwnsInert ? undefined : isCovered || undefined}
      {...stylex.props(
        styles.barLayer,
        barHits === 'controls' && styles.barHitsControlsOnly,
        isCovered && styles.barLayerCovered,
      )}>
      <div ref={clip.ref} {...stylex.props(styles.barClip)}>
        <div
          ref={clipContent.ref}
          {...stylex.props(
            styles.barRow,
            barSafeArea === 'insets' && styles.barRowSafe,
          )}>
          <div
            aria-hidden
            data-navigation-bar-background
            {...stylex.props(styles.barLayerBackground)}
          />
          <div {...stylex.props(styles.barStart)} />
          <h2
            ref={titleRefs}
            tabIndex={-1}
            aria-hidden={isLargeTitleShown || undefined}
            aria-label={props.titleContent != null ? props.title : undefined}
            {...stylex.props(
              styles.barTitle,
              focusOutlineStyles.focusVisible,
              barHits === 'controls' && styles.barHitsControl,
            )}>
            {props.titleContent ?? props.title}
          </h2>
          <div {...stylex.props(styles.barEnd)}>
            {barHits === 'controls' ? (
              <div {...stylex.props(styles.barHitsContents)}>
                {props.endContent}
              </div>
            ) : (
              props.endContent
            )}
          </div>
          <div
            ref={barDim.ref}
            aria-hidden
            data-navigation-bar-dim
            {...stylex.props(
              styles.dim,
              styles.barDim,
              dynamicStyles.dimColor(navigation.dimmingAlpha),
            )}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * The back button: one for the stack, over the moving bars. Its glass
 * platter shows from a push's first frame; its chevron fades in and out on
 * its own clock (the stack drives both).
 */
function BackControl({
  label,
  onBack,
  isInert,
  control,
  chevron,
  barSafeArea,
}: {
  label: string;
  onBack: () => void;
  isInert: boolean;
  barSafeArea: 'none' | 'insets';
  control: (element: HTMLElement | null) => void;
  chevron: (element: HTMLElement | null) => void;
}) {
  // The motion engine takes an HTML element, and the icon's ref reaches its
  // inner SVG. So the animator binds the icon's wrapper, the button's first
  // child.
  const buttonRef = useCallback(
    (button: HTMLButtonElement | null) => {
      const icon = button?.firstElementChild;
      chevron(isHTMLElement(icon) ? icon : null);
    },
    [chevron],
  );
  return (
    <div
      ref={control}
      inert={isInert || undefined}
      {...stylex.props(
        styles.backControl,
        barSafeArea === 'insets' && styles.backControlSafe,
      )}>
      <button
        ref={buttonRef}
        type="button"
        onClick={onBack}
        aria-label={label}
        data-navigation-back
        {...stylex.props(styles.back)}>
        <Icon icon="chevronLeft" color="inherit" xstyle={styles.backIcon} />
      </button>
    </div>
  );
}

// =============================================================================
// Screen
// =============================================================================

/**
 * One screen of a NavigationStack. Its props describe the screen (title,
 * back title, end content, content); the stack lays it out.
 */
export function NavigationScreen(_props: NavigationScreenProps): ReactNode {
  // Rendered by NavigationStack, which reads these props; on its own it is
  // nothing.
  return null;
}
NavigationScreen.displayName = 'NavigationScreen';

// =============================================================================
// Stack
// =============================================================================

interface Transition {
  id: number;
  kind: 'push' | 'pop' | 'none';
  /** The screen on top when the transition ends (push) or leaving (pop). */
  top: string;
  /** The screen under it. */
  under: string | null;
  /** A cut: the change lands at rest, with no motion. */
  cut?: boolean;
  /** The change keeps focus where it is. */
  keepFocus?: boolean;
  /** The element the change focuses in the screen it puts on top. */
  focusTarget?: NavigationFocusTarget;
  /** What started the change. */
  cause?: NavigationTransitionCause;
}

/**
 * The retained screens after `popped` leave the path, most recent last,
 * trimmed to `limit`. An evicted screen is not retained.
 */
function keepRetained(
  list: ScreenModel[],
  popped: ScreenModel[],
  limit: number,
  evicted: readonly string[],
): ScreenModel[] {
  if (limit <= 0) {
    return [];
  }
  const keys = new Set(popped.map(model => model.key));
  return [
    ...list.filter(model => !keys.has(model.key)),
    ...popped.filter(model => !evicted.includes(model.key)),
  ].slice(-limit);
}

interface ViewState {
  keys: string;
  models: ScreenModel[];
  leaving: ScreenModel | null;
  /**
   * Prototype only (replaceMotion `push`): the old top a same-depth push
   * moves over, until it settles.
   */
  replaced: ScreenModel | null;
  transition: Transition;
  retained: ScreenModel[];
  prepared: ScreenModel | null;
  /**
   * Screens the app evicted while they were on the path or leaving: their
   * pop does not retain them.
   */
  evicted: string[];
  /** Every mounted screen, in the order it first mounted. */
  order: string[];
}

/**
 * The view with its card order kept: a mounted screen keeps its place, and a
 * new one goes last. A card that keeps its place in the DOM keeps its scroll.
 */
function withOrder(next: ViewState): ViewState {
  const mounted = [
    ...next.models,
    ...(next.leaving == null ? [] : [next.leaving]),
    ...(next.replaced == null ? [] : [next.replaced]),
    ...next.retained,
    ...(next.prepared == null ? [] : [next.prepared]),
  ].map(model => model.key);
  const order = next.order.filter(key => mounted.includes(key));
  for (const key of mounted) {
    if (!order.includes(key)) {
      order.push(key);
    }
  }
  return {...next, order};
}

/**
 * Whether a value is an element, by its node type. `instanceof` reads the
 * constructors of the window running this module. A stack rendered into
 * another window (an iframe, a picture-in-picture window) does not use them.
 */
function isElement(value: unknown): value is Element {
  return (
    typeof value === 'object' &&
    value != null &&
    (value as Partial<Node>).nodeType === 1
  );
}

function isHTMLElement(value: unknown): value is HTMLElement {
  return (
    isElement(value) && value.namespaceURI === 'http://www.w3.org/1999/xhtml'
  );
}

/** What a press on a control's label or icon gives focus back to. */
const FOCUSABLE_CONTROL =
  'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/** The stack's writing direction, as core reads it. */
function writingDirection(element: HTMLElement | null): 'ltr' | 'rtl' {
  return isRtlElement(element) ? 'rtl' : 'ltr';
}

/** When a transition's animations start, as the animator's call options. */
type TransitionClock = {at?: number; start?: 'next-frame'};

/**
 * Prototype only: a spring that runs `k` times slower with the same damping
 * ratio, in the description's own form. The undamped period scales by k, so
 * a physical spring keeps its mass and divides its stiffness by k² and its
 * damping by k.
 */
function scaleSpringTime(
  spring: SpringDescription,
  k: number,
): SpringDescription {
  if ('stiffness' in spring) {
    return {
      mass: spring.mass ?? 1,
      stiffness: spring.stiffness / (k * k),
      damping: spring.damping / k,
    };
  }
  if ('bounce' in spring) {
    return {duration: spring.duration * k, bounce: spring.bounce};
  }
  return {response: spring.response * k, dampingRatio: spring.dampingRatio};
}

/**
 * The clock of a transition. A finger's release keeps its release time, so
 * the spring continues from the frame the finger left. A transition from rest
 * leaves its start to the animator. The browser's commit then dates it. So a
 * heavy commit or a later listener's block delays the motion. It never skips
 * ahead. In an input event's own task (a tap on a row, a key), the motion
 * starts at the first frame after that task.
 */
function transitionClock(
  releasedAt: number | undefined,
  isInputTask: boolean,
): TransitionClock {
  if (releasedAt != null) {
    return {at: releasedAt};
  }
  return isInputTask ? {start: 'next-frame'} : {};
}

/** The pointer, key and touch events a person's press dispatches. */
const INPUT_EVENT_TYPES: ReadonlySet<string> = new Set([
  'click',
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'touchstart',
  'touchend',
  'keydown',
  'keyup',
]);

/**
 * The page is dispatching an input event (a pointer, a key, a touch) now.
 * The fallback for a push the app starts outside the stack's own handlers.
 */
function isDispatchingInput(
  view: (Window & typeof globalThis) | null | undefined,
): boolean {
  if (view == null) {
    return false;
  }
  const event: unknown = Reflect.get(view, 'event');
  return event instanceof view.Event && INPUT_EVENT_TYPES.has(event.type);
}

/**
 * Whether the browser has just animated a history traversal itself, such as
 * Safari's edge swipe. The browser says so with `hasUAVisualTransition` on
 * the Navigation API's `navigate` event and on `popstate`. The mark lasts two
 * frames, long enough for the app to commit the path change the traversal
 * causes. `take` reads the mark and clears it, so it applies to one
 * transition only. `attach` listens on an element's window and returns the
 * removal.
 */
function usePlatformAnimatedTraversal(): {
  attach: (element: Element) => () => void;
  take: () => boolean;
} {
  const markRef = useRef(false);
  return useMemo(
    () => ({
      attach: (element: Element) => {
        const view = element.ownerDocument.defaultView;
        if (view == null) {
          return () => {};
        }
        let frame = 0;
        const mark = (event: Event) => {
          if (Reflect.get(event, 'hasUAVisualTransition') !== true) {
            return;
          }
          markRef.current = true;
          view.cancelAnimationFrame(frame);
          frame = view.requestAnimationFrame(() => {
            frame = view.requestAnimationFrame(() => {
              markRef.current = false;
            });
          });
        };
        // Capture runs first at the window, before an app's own popstate
        // listener commits the path change.
        view.addEventListener('popstate', mark, {capture: true});
        const historyNavigation: unknown = Reflect.get(view, 'navigation');
        const navigationTarget =
          historyNavigation instanceof view.EventTarget
            ? historyNavigation
            : null;
        navigationTarget?.addEventListener('navigate', mark);
        return () => {
          view.cancelAnimationFrame(frame);
          // The frame that clears the mark does not run, so clear it here.
          markRef.current = false;
          view.removeEventListener('popstate', mark, {capture: true});
          navigationTarget?.removeEventListener('navigate', mark);
        };
      },
      take: () => {
        const isMarked = markRef.current;
        markRef.current = false;
        return isMarked;
      },
    }),
    [],
  );
}

/**
 * A push/pop navigator: UINavigationController's transitions, back button
 * and back swipes, on the compositor.
 *
 * The app owns the path (`path` + `onPathChange`). The stack renders the
 * root screen and one screen per entry, top last. It animates the change
 * whenever the path gains or loses its top entry, except after a history
 * traversal the browser has animated itself.
 *
 * Motion is UIKit's, measured on iOS 26.2 (motion/uikit/navigation.ts). A
 * push is a critically damped spring (response 0.3 s) that starts at 8.773
 * widths per second. The card underneath moves at 0.3 of the top card's
 * speed, under a 10 % black dimming. Each screen's bar moves with it.
 * Every layer runs on the compositor (core's animator), so a busy main thread
 * does not stall a push or a pop. The recognizer tracks the back swipe 1:1,
 * from the leading screen edge or, as on iOS 26, from anywhere in the
 * content. The compositor plays its release. The swipe finishes when
 * progress plus 0.35 s of velocity passes half the width. It finishes on a
 * spring (0.3 s, ζ 0.85) that starts at the finger's speed. Nothing waits
 * for a push. A pop during a push turns it around from where it is, and a
 * finger can grab the moving card.
 *
 * The bar is iOS 26's (measured). Each screen has its own opaque bar that
 * moves with its screen. So a pushed title slides in with its screen and
 * covers the one it replaces, which rides the parallax underneath. Under a
 * finger the revealed bar holds still. Back is one 44 pt circle over the
 * bars. It holds only the chevron and takes its name from the screen it
 * returns to. On a push from the root, its platter is there from the first
 * frame, and the chevron fades in a beat later. On a pop to the root, the
 * chevron fades out at once and the platter leaves with the screen. A back
 * swipe leaves it alone until the pop finishes.
 *
 * Under a finger the bars paint no background and no hairline, as iOS 26's
 * do. Each screen carries a scroll edge effect: a veil of the body colour
 * that comes in once the content has moved 10px under the bar. The veil
 * fades for a finger's scroll and rides the screen's card through a push, a
 * pop or a back swipe. The bar a card covers is cut at that card's leading
 * edge. A mouse keeps the bar's surface and hairline.
 *
 * In a browser tab the screen's leading edge is the browser's own back
 * swipe, which iOS Safari keeps. So the stack's edge swipe runs only in a
 * home-screen web app (`navigator.standalone`). The content swipe ignores
 * touches that start in that edge band.
 *
 * Reduced Motion is the animator's. Under a finger the incoming screen fades
 * in where it lands, and the outgoing one fades out in 200 ms. Nothing
 * travels and nothing dims. Under a mouse the change is immediate. A finger's
 * back swipe still tracks it, and what its release starts fades on any
 * pointer.
 *
 * Accessibility: covered screens are `inert`. A push moves focus to the new
 * screen's title, unless focus is already in that screen; a pop returns it
 * to the control that pushed the screen.
 * The back button is a real button named by the screen it returns to.
 */
export function NavigationStack<T>({
  root,
  path,
  onPathChange,
  renderScreen,
  getKey,
  isInteractivePopEnabled = true,
  retainPopped = 0,
  pathTransition = 'default',
  onTransition,
  flipTiming = 'commit',
  awayStyle = 'as-is',
  onTrace,
  motionTimeScale = 1,
  replaceMotion = 'in-place',
  barSafeArea = 'none',
  barHits = 'box',
  label,
  'data-testid': testId,
}: NavigationStackProps<T>) {
  const t = useTranslator();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardsRef = useRef<HTMLDivElement>(null);
  // Prototype flip timings: the stack flips the screens' `inert` itself.
  const stackOwnsInert = flipTiming !== 'commit';
  const onTraceRef = useCommittedRef(onTrace);
  const timeScaleRef = useCommittedRef(
    Number.isFinite(motionTimeScale) && motionTimeScale > 0
      ? motionTimeScale
      : 1,
  );
  const trace = useCallback(
    (event: NavigationTraceEvent) => onTraceRef.current?.(event),
    [onTraceRef],
  );
  const platformTraversal = usePlatformAnimatedTraversal();
  const [registry] = useState<Registry>(() => new Map());
  // The last input decides whether a moved focus shows its ring.
  const {ref: trackModality, readModality} = useInteractionModalityTracking();
  const containerCallback = useCallback(
    (element: HTMLDivElement | null) => {
      containerRef.current = element;
      const release = trackModality(element);
      const detachTraversal =
        element == null ? null : platformTraversal.attach(element);
      return () => {
        release?.();
        detachTraversal?.();
        containerRef.current = null;
      };
    },
    [trackModality, platformTraversal],
  );
  // Screens whose large title has scrolled under the bar. The ref holds the
  // same set for the handlers and effects below; only the handler changes it.
  const [collapsedTitles, setCollapsedTitles] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const collapsedRef = useRef(collapsedTitles);
  const onLargeTitleCollapse = useCallback(
    (key: string, isCollapsed: boolean) => {
      const current = collapsedRef.current;
      if (current.has(key) === isCollapsed) {
        return;
      }
      const next = new Set(current);
      if (isCollapsed) {
        next.add(key);
      } else {
        next.delete(key);
      }
      collapsedRef.current = next;
      setCollapsedTitles(next);
    },
    [],
  );

  // The screens on the path, root first.
  const models = useMemo<ScreenModel[]>(() => {
    const list: ScreenModel[] = [{key: 'root', element: root, source: null}];
    path.forEach((entry, index) => {
      list.push({
        key: `screen-${getKey ? getKey(entry, index) : index}`,
        element: renderScreen(entry, index),
        source: null,
      });
    });
    return list;
  }, [root, path, renderScreen, getKey]);
  const keys = models.map(model => model.key).join('\u0000');

  // Sources of pushes, by screen key (focus returns there on the pop).
  const sourcesRef = useRef(new Map<string, Element | null>());
  // The last control activated inside the stack: what a push it starts came
  // from.
  const lastActivationRef = useRef<{target: Element; at: number} | null>(null);
  // A pending push source handed to push(): applied to the new top.
  const pendingSourceRef = useRef<Element | null | undefined>(undefined);
  // An interactive release in flight: the pop it commits continues from the
  // finger's velocity instead of starting a programmatic pop.
  const releaseRef = useRef<{velocity: number} | null>(null);

  // Derived during render, so a popped screen is still rendered (leaving) in
  // the very commit that drops it from the path.
  // Retention keys screens by `getKey`: a position names no entry.
  const retainLimit =
    getKey == null
      ? 0
      : Math.max(0, Math.min(4, Math.floor(retainPopped) || 0));
  const retainLimitRef = useCommittedRef(retainLimit);
  // Paths a cut change made: the derivation below reads them.
  const [cutPaths] = useState(() => new WeakSet<object>());
  const [keepFocusPaths] = useState(() => new WeakSet<object>());
  const [focusTargetPaths] = useState(
    () => new WeakMap<object, NavigationFocusTarget>(),
  );
  // What started each path the stack itself asks for; any other path is the
  // app setting it directly.
  const [causePaths] = useState(
    () => new WeakMap<object, NavigationTransitionCause>(),
  );
  const [view, setView] = useState<ViewState>(() => ({
    keys,
    models,
    leaving: null,
    replaced: null,
    retained: [],
    prepared: null,
    evicted: [],
    order: models.map(model => model.key),
    transition: {
      id: 0,
      kind: 'none',
      top: models.at(-1)?.key ?? 'root',
      under: null,
    },
  }));

  if (view.keys !== keys) {
    const before = view.models;
    const isPrefix = (shorter: ScreenModel[], longer: ScreenModel[]) =>
      shorter.every((model, i) => longer[i]?.key === model.key);
    const cut = cutPaths.has(path) || pathTransition === 'cut';
    const keepFocus = keepFocusPaths.has(path);
    const focusTarget = focusTargetPaths.get(path);
    const cause = causePaths.get(path) ?? 'path';
    let transition: Transition;
    let leaving: ScreenModel | null = null;
    // A pop still leaving is popped all the same.
    let retained =
      view.leaving == null
        ? view.retained
        : keepRetained(
            view.retained,
            [view.leaving],
            retainLimit,
            view.evicted,
          );
    let prepared = view.prepared;
    // A same-depth push still under way drops its old top all the same.
    if (view.replaced != null) {
      retained = keepRetained(
        retained,
        [view.replaced],
        retainLimit,
        view.evicted,
      );
    }
    let replaced: ScreenModel | null = null;
    if (models.length === before.length + 1 && isPrefix(before, models)) {
      transition = {
        id: view.transition.id + 1,
        kind: 'push',
        top: models[models.length - 1].key,
        under: before[before.length - 1]?.key ?? null,
        cut,
        keepFocus,
        focusTarget,
        cause,
      };
    } else if (models.length < before.length && isPrefix(models, before)) {
      const popped = before.slice(models.length);
      const top = popped[popped.length - 1];
      leaving = cut ? null : top;
      transition = {
        id: view.transition.id + 1,
        kind: 'pop',
        top: top.key,
        under: models[models.length - 1].key,
        cut,
        keepFocus,
        focusTarget,
        cause,
      };
      retained = keepRetained(
        retained,
        cut ? popped : popped.slice(0, -1),
        retainLimit,
        view.evicted,
      );
    } else if (
      cut &&
      models.length === before.length &&
      models.length > 1 &&
      isPrefix(models.slice(0, -1), before)
    ) {
      // A cut that changes the top entry pops the old screen, which retention
      // may keep, and lands the new one at rest.
      retained = keepRetained(
        retained,
        [before[before.length - 1]],
        retainLimit,
        view.evicted,
      );
      transition = {
        id: view.transition.id + 1,
        kind: 'push',
        top: models[models.length - 1].key,
        under: models[models.length - 2].key,
        cut,
        keepFocus,
        focusTarget,
        cause,
      };
    } else if (
      replaceMotion === 'push' &&
      models.length === before.length &&
      models.length > 1 &&
      isPrefix(models.slice(0, -1), before)
    ) {
      // Prototype: a same-depth change of the top moves as one push over the
      // old top, which stays mounted under it until the push settles.
      replaced = before[before.length - 1];
      transition = {
        id: view.transition.id + 1,
        kind: 'push',
        top: models[models.length - 1].key,
        under: replaced.key,
        keepFocus,
        focusTarget,
        cause,
      };
    } else {
      transition = {
        id: view.transition.id + 1,
        kind: 'none',
        top: models[models.length - 1].key,
        under: null,
      };
    }
    // A screen back on the path keeps its instance: it is no longer hidden.
    const onPath = new Set(models.map(model => model.key));
    retained = retained.filter(model => !onPath.has(model.key));
    if (prepared != null && onPath.has(prepared.key)) {
      prepared = null;
    }
    // An eviction holds until its screen has left the path and the pop.
    const evicted = view.evicted.filter(
      key => onPath.has(key) || leaving?.key === key || replaced?.key === key,
    );
    setView(
      withOrder({
        keys,
        models,
        leaving,
        replaced,
        transition,
        retained,
        prepared,
        evicted,
        order: view.order,
      }),
    );
  } else if (view.models !== models) {
    // Same screens, new elements (the app re-rendered): keep them current.
    setView({...view, models});
  }

  const depth = models.length - 1;
  // A same-depth push's old top stays under the new one until it settles.
  const rendered = view.leaving
    ? [...view.models, view.leaving]
    : view.replaced != null
      ? [...view.models.slice(0, -1), view.replaced, ...view.models.slice(-1)]
      : view.models;
  const topKey = view.leaving
    ? view.leaving.key
    : (view.models.at(-1)?.key ?? 'root');
  // While a pop runs, the screen it reveals; otherwise the one under the top
  // (a finished pop's `transition.under` is the new top itself).
  const underKey =
    view.leaving != null
      ? view.transition.under
      : view.replaced != null
        ? view.replaced.key
        : (view.models.at(-2)?.key ?? null);

  // ---------------------------------------------------------------------------
  // Transition driver
  // ---------------------------------------------------------------------------

  const runningRef = useRef<{id: number; done: boolean} | null>(null);
  // The clock the last transition's screens run on (their start), so the
  // back chevron keeps time with them.
  const startedRef = useRef<TransitionClock>({});
  // A click or key press in the stack is being handled in this task
  // (rememberActivation).
  const inputTaskRef = useRef(false);
  // A pop's focus return, waiting for the commit that drops the leaving
  // screen (until then every screen is `inert` and cannot take focus).
  const pendingFocusRef = useRef<{
    popped: string;
    revealed: string;
    focusTarget?: NavigationFocusTarget;
  } | null>(null);
  const progressRef = useRef(0);
  // The top card's motion in the last change the driver started.
  const topHandleRef = useRef<ReturnType<MotionEngine['animate']> | null>(null);
  // Prototype flip timings: the guard over the cards, and whether it is up.
  const guardRef = useRef<HTMLDivElement | null>(null);
  const guardActiveRef = useRef(false);
  // The back button's platter and chevron (one for the stack).
  const backControl = useMotionEngine();
  const backChevron = useMotionEngine();

  const layersOf = useCallback(
    (key: string | null) => (key == null ? null : (registry.get(key) ?? null)),
    [registry],
  );

  // Under a finger the bars are iOS 26's: clear, so a covered bar would show
  // through the card above it. UIKit's covering view cuts the title under it
  // at its leading edge. Here the covered bar's clip box follows the top
  // card's leading edge, and the row inside it holds still. At rest the box
  // is shut. While the cards travel it moves on their spring, or with the
  // finger. The stack reads the touch presentation as each move starts, as
  // the swipes do. A mouse keeps opaque bars and the boxes at identity.
  const clearBarsRef = useRef(false);
  const readClearBars = useCallback(() => {
    clearBarsRef.current = isCoarsePointer(
      containerRef.current?.ownerDocument.defaultView,
    );
    return clearBarsRef.current;
  }, []);
  /**
   * Where the covered bar's box goes so its edge meets the top card's
   * leading edge (the top card at `topX`, the covered bar at `underBarX`).
   */
  const clipXFor = useCallback((topX: number, underBarX: number) => {
    const width = cardsRef.current?.clientWidth ?? 0;
    const sign = writingDirection(containerRef.current) === 'rtl' ? -1 : 1;
    return topX - underBarX - sign * width;
  }, []);
  const setClip = useCallback(
    (key: string | null, x: number) => {
      const layers = layersOf(key);
      layers?.barClip?.set({x});
      layers?.barClipContent?.set({x: -x});
    },
    [layersOf],
  );

  const shownBarsRef = useRef<ReadonlySet<string>>(new Set());
  // A bar that mounts covered parks at the parallax, as `settle` parks a
  // covered screen. A pop that reveals a screen two levels down brings one.
  // Under a finger it is cut away at the top card's leading edge; under a
  // mouse it is whole, under the opaque top bar. A bar that was already shown
  // keeps its place, and the transition moves it. This drives the bars'
  // compositor animators, the system it syncs.
  useLayoutEffect(() => {
    const before = shownBarsRef.current;
    shownBarsRef.current = new Set(
      underKey == null ? [topKey] : [topKey, underKey],
    );
    if (underKey == null || before.has(underKey)) {
      return;
    }
    const values = layersAt(
      0,
      cardsRef.current?.clientWidth ?? 0,
      writingDirection(containerRef.current),
    );
    layersOf(underKey)?.bar?.set({x: values.underX});
    setClip(underKey, readClearBars() ? clipXFor(0, values.underX) : 0);
  }, [topKey, underKey, layersOf, readClearBars, setClip, clipXFor]);

  const {isTouch} = useTouchPresentation();
  const touchSeenRef = useRef(isTouch);
  // The touch presentation can change while a screen is covered (a tablet
  // losing its mouse). The bars' backgrounds follow it at once, so the
  // covered bar's cut follows it too. A running move reads it again as it
  // settles. This drives the bars' compositor animators, the system it syncs.
  useLayoutEffect(() => {
    if (touchSeenRef.current === isTouch) {
      return;
    }
    touchSeenRef.current = isTouch;
    const running = runningRef.current;
    if (underKey == null || (running != null && !running.done)) {
      return;
    }
    const values = layersAt(
      0,
      cardsRef.current?.clientWidth ?? 0,
      writingDirection(containerRef.current),
    );
    setClip(underKey, readClearBars() ? clipXFor(0, values.underX) : 0);
  }, [isTouch, underKey, readClearBars, setClip, clipXFor]);

  /**
   * Writes the layers for progress p (a finger's frame, or a transition's
   * first one; no animation). The top bar moves with its card. Under a
   * finger the revealed bar holds still where it rests, as UIKit's does.
   * `underBar: 'ride'` puts it at its card's parallax instead, where a
   * programmatic pop starts it.
   */
  const setProgress = useCallback(
    (
      p: number,
      top: string,
      under: string | null,
      underBar: 'rest' | 'ride' = 'rest',
    ) => {
      const width = cardsRef.current?.clientWidth ?? 0;
      const direction = writingDirection(containerRef.current);
      const values = layersAt(p, width, direction);
      const topLayers = layersOf(top);
      const underLayers = layersOf(under);
      topLayers?.card?.set({x: values.topX});
      topLayers?.bar?.set({x: values.topX});
      underLayers?.card?.set({x: values.underX});
      const underBarX = underBar === 'ride' ? values.underX : 0;
      underLayers?.bar?.set({x: underBarX});
      underLayers?.dim?.set({opacity: values.dim});
      underLayers?.barDim?.set({opacity: values.dim});
      // Under a finger the covered bar is cut where the top card's leading
      // edge is; under a mouse both bars are whole.
      setClip(top, 0);
      setClip(
        under,
        clearBarsRef.current ? clipXFor(values.topX, underBarX) : 0,
      );
      progressRef.current = p;
    },
    [layersOf, setClip, clipXFor],
  );

  /**
   * Springs the layers to progress `to`. `dp` is the progress velocity to
   * start from (omit it to keep the velocity the layers have on screen).
   * `releasedAt` is a finger's release time; without it the springs start on
   * the animator's clock (transitionClock).
   */
  const animateProgress = useCallback(
    (
      to: 0 | 1,
      top: string,
      under: string | null,
      nativeSpring: SpringDescription,
      nativeDp: number | undefined,
      release: boolean,
      underBar: 'rest' | 'ride',
      releasedAt?: number,
    ): Promise<boolean> => {
      // Prototype only: a time scale stretches the motion's curve, with the
      // spring resolved first so a theme's spring is the one stretched.
      const timeScale = timeScaleRef.current;
      const spring =
        timeScale === 1
          ? nativeSpring
          : scaleSpringTime(
              resolveMotion(containerRef.current, nativeSpring),
              timeScale,
            );
      const dp = nativeDp == null ? nativeDp : nativeDp / timeScale;
      const width = cardsRef.current?.clientWidth ?? 0;
      const direction = writingDirection(containerRef.current);
      const values = layersAt(to, width, direction);
      const velocity =
        dp == null ? null : layerVelocities(dp, width, direction);
      const clock = transitionClock(
        releasedAt,
        inputTaskRef.current ||
          isDispatchingInput(containerRef.current?.ownerDocument.defaultView),
      );
      const topLayers = layersOf(top);
      const underLayers = layersOf(under);
      const handles = [];
      // Reduced Motion is the animator's; `crossfadeAs` says which card
      // enters (fades in where it lands) and which leaves (fades out in
      // place). A finger's release fades on any pointer (`touchRelease`).
      if (topLayers?.card) {
        const topHandle = topLayers.card.animate(
          {x: values.topX},
          {spring, velocity: velocity ? {x: velocity.topX} : undefined},
          {
            ...clock,
            touchRelease: release,
            crossfadeAs: to === 0 ? 'entrance' : 'exit',
          },
        );
        topHandleRef.current = topHandle;
        handles.push(topHandle);
        startedRef.current = clock;
      }
      // The bars move with their cards (each screen's bar is part of it in
      // UIKit): the incoming one covers the outgoing title.
      if (topLayers?.bar) {
        handles.push(
          topLayers.bar.animate(
            {x: values.topX},
            {spring, velocity: velocity ? {x: velocity.topX} : undefined},
            {...clock, touchRelease: release},
          ),
        );
      }
      if (underLayers?.bar && underBar === 'ride') {
        handles.push(
          underLayers.bar.animate(
            {x: values.underX},
            {spring, velocity: velocity ? {x: velocity.underX} : undefined},
            {...clock, touchRelease: release},
          ),
        );
      }
      if (underLayers?.card) {
        handles.push(
          underLayers.card.animate(
            {x: values.underX},
            {spring, velocity: velocity ? {x: velocity.underX} : undefined},
            {
              ...clock,
              touchRelease: release,
              crossfadeAs: to === 1 ? 'entrance' : 'exit',
            },
          ),
        );
      }
      if (clearBarsRef.current) {
        // Under a finger the covered bar's box rides the top card's leading
        // edge on the same spring, from the same start and velocity. The
        // difference of the two bars' curves is the same curve. There is no
        // clamp: an overshoot past rest stays cut. Reduced Motion's
        // cross-fade has no travel: the titles swap at once, as UIKit's do.
        const underBarTo =
          underBar === 'ride'
            ? values.underX
            : (underLayers?.bar?.get('x') ?? 0);
        const clipTo = clipXFor(values.topX, underBarTo);
        setClip(top, 0);
        if (
          (topLayers?.card?.reducedMotion({touchRelease: release}) ?? 'off') !==
          'off'
        ) {
          setClip(under, clipTo);
          if (to === 1) {
            // A pop: the leaving bar goes at once too.
            setClip(top, direction === 'rtl' ? width : -width);
          }
        } else if (underLayers?.barClip && underLayers.barClipContent) {
          const clipVelocity =
            velocity == null
              ? undefined
              : velocity.topX - (underBar === 'ride' ? velocity.underX : 0);
          handles.push(
            underLayers.barClip.animate(
              {x: clipTo},
              {
                spring,
                velocity: clipVelocity == null ? undefined : {x: clipVelocity},
              },
              {...clock, touchRelease: release},
            ),
            underLayers.barClipContent.animate(
              {x: -clipTo},
              {
                spring,
                velocity: clipVelocity == null ? undefined : {x: -clipVelocity},
              },
              {...clock, touchRelease: release},
            ),
          );
        }
      } else {
        // Under a mouse both bars are whole, also after a pointer that was
        // coarse left a cut.
        setClip(top, 0);
        setClip(under, 0);
      }
      for (const dim of [underLayers?.dim, underLayers?.barDim]) {
        if (dim == null) {
          continue;
        }
        if (dim.reducedMotion({touchRelease: release}) !== 'off') {
          // A Reduced Motion fade has no dimming: the shade belongs to the
          // slide.
          dim.set({opacity: 0});
        } else {
          handles.push(
            dim.animate(
              {opacity: values.dim},
              {
                spring,
                velocity: velocity ? {opacity: velocity.dim} : undefined,
              },
              {...clock, touchRelease: release},
            ),
          );
        }
      }
      progressRef.current = to;
      return Promise.all(handles.map(async handle => handle.finished)).then(
        results => results.every(Boolean),
      );
    },
    [layersOf, setClip, clipXFor, timeScaleRef],
  );

  /**
   * The back button on a push from the root or a pop to it, as UIKit's. On
   * the push the platter is there from the first frame, and the chevron
   * fades in a beat later. On the pop the chevron fades out at once, and the
   * platter leaves with the screen. Both fades are the back-button spring;
   * the push's delay is the navigation table's, as measured.
   */
  const fadeBack = useCallback(
    (kind: 'push' | 'pop', under: string | null, release = false) => {
      const isRoot = under != null && view.models[0]?.key === under;
      const element = containerRef.current;
      const spring = springs.navigationBackButton;
      if (!isRoot) {
        return;
      }
      const delay =
        (kind === 'pop'
          ? 0
          : resolveMotion(element, navigation, 'backChevronPushDelayMs')) *
        timeScaleRef.current;
      if (kind === 'push') {
        backControl.animator.set({opacity: 1});
        backChevron.animator.set({opacity: 0});
      }
      // On the screens' clock, and starting with them. The delay is part of
      // the curve, so the whole fade is one compositor animation. A busy main
      // thread cannot hold it back. In WebKit a start in the future would
      // wait for the main thread.
      const from = kind === 'push' ? 0 : 1;
      const to = kind === 'push' ? 1 : 0;
      const resolved = resolveMotion(element, spring);
      const fade = solveSpring(
        toSpring(
          timeScaleRef.current === 1
            ? resolved
            : scaleSpringTime(resolved, timeScaleRef.current),
        ),
        {from, to},
      );
      const delayS = delay / 1000;
      backChevron.animator.play(
        {
          opacity: {
            duration: delayS + fade.settleTime(0.001),
            at: t => (t < delayS ? from : fade.value(t - delayS)),
            velocity: t => (t < delayS ? 0 : fade.velocity(t - delayS)),
          },
        },
        {...startedRef.current, touchRelease: release},
      );
    },
    [view.models, backControl.animator, backChevron.animator, timeScaleRef],
  );

  /** Puts a screen's layers at rest: on top, covered, or off. */
  const settle = useCallback(
    (key: string, role: 'top' | 'covered') => {
      const layers = layersOf(key);
      const width = cardsRef.current?.clientWidth ?? 0;
      const direction = writingDirection(containerRef.current);
      const values = layersAt(0, width, direction);
      if (role === 'top') {
        layers?.card?.set({x: 0, opacity: 1});
        layers?.dim?.set({opacity: 0});
        layers?.bar?.set({x: 0});
        layers?.barDim?.set({opacity: 0});
        // A screen on top shows its whole bar, under any pointer.
        setClip(key, 0);
      } else {
        // Covered: parked at the parallax, under the top screen and its bar.
        layers?.card?.set({x: values.underX, opacity: 1});
        layers?.dim?.set({opacity: 1});
        layers?.bar?.set({x: values.underX});
        layers?.barDim?.set({opacity: 1});
        // Under a finger cut away at the top card's leading edge (the top
        // card at rest); under a mouse whole, parked under the opaque bar.
        // Read again here: the pointer may have changed during the move.
        setClip(key, readClearBars() ? clipXFor(0, values.underX) : 0);
      }
    },
    [layersOf, readClearBars, setClip, clipXFor],
  );

  /** Whether focus is inside the screen keyed `key`. */
  const focusIsIn = useCallback((key: string | null) => {
    const cards = cardsRef.current;
    const active = cards?.ownerDocument.activeElement;
    if (cards == null || active == null || key == null) {
      return false;
    }
    const card = [...cards.children].find(
      child => child.getAttribute('data-navigation-screen') === key,
    );
    return card != null && card.contains(active);
  }, []);

  // The props of a mounted screen, read from the committed view.
  const committedViewRef = useCommittedRef(view);
  const screenPropsOf = useCallback(
    (key: string): NavigationScreenProps | null => {
      const current = committedViewRef.current;
      const model = [
        ...current.models,
        ...(current.leaving == null ? [] : [current.leaving]),
        ...(current.replaced == null ? [] : [current.replaced]),
        ...current.retained,
      ].find(screen => screen.key === key);
      return model?.element.props ?? null;
    },
    [committedViewRef],
  );
  const announce = useAnnounce();

  const focusAfter = useCallback(
    (
      kind: 'push' | 'pop',
      key: string,
      revealed?: string,
      focusTarget?: NavigationFocusTarget,
    ) => {
      const container = containerRef.current;
      // Only move focus when it was in the stack or nowhere: never take it
      // from elsewhere on the page.
      if (container == null || !isFocusLost(container)) {
        return;
      }
      // Nor from the screen now on top: focus a person moved into it before
      // the transition settled (a tap on its field mid-push) stays there.
      const target = revealed ?? key;
      const active = container.ownerDocument.activeElement;
      // This stack's own cards only: a stack nested in a screen has cards too.
      const topCard = [...(cardsRef.current?.children ?? [])].find(
        card => card.getAttribute('data-navigation-screen') === target,
      );
      if (topCard != null && active != null && topCard.contains(active)) {
        return;
      }
      // The moved focus shows its ring by the last input, as Core's overlays
      // do. After a key it shows; after a tap it does not.
      const modality = readModality();
      const focus = (element: HTMLElement) =>
        focusForLastInput(element, {preventScroll: true}, modality);
      // Focus on an element other than the title, in a screen a push brings
      // in. A screen reader reads only that element, so the screen's name is
      // announced once with it.
      const focusInTop = (element: HTMLElement | null | undefined) => {
        if (
          !isHTMLElement(element) ||
          !element.isConnected ||
          topCard == null ||
          !topCard.contains(element)
        ) {
          return false;
        }
        focus(element);
        if (element.ownerDocument.activeElement !== element) {
          return false;
        }
        if (kind === 'push') {
          const title = screenPropsOf(target)?.title;
          if (title) {
            announce(title);
          }
        }
        return true;
      };
      if (
        focusTarget != null &&
        focusInTop(
          isHTMLElement(focusTarget) ? focusTarget : focusTarget.current,
        )
      ) {
        return;
      }
      if (kind === 'pop') {
        const source = sourcesRef.current.get(key);
        sourcesRef.current.delete(key);
        if (isHTMLElement(source) && source.isConnected) {
          focus(source);
          // A control that can no longer take focus falls through to the
          // title.
          if (source.ownerDocument.activeElement === source) {
            return;
          }
        }
      }
      // A screen with no bar can name the element that takes its title's focus.
      const props = screenPropsOf(target);
      if (
        props?.isBarHidden === true &&
        props.titleFocusRef != null &&
        focusInTop(props.titleFocusRef.current)
      ) {
        return;
      }
      // Else the screen now on top (the one pushed, or the one revealed): its
      // visible title, the large title while it shows, else the bar's.
      const layers = layersOf(target);
      const large = layers?.largeTitleElement;
      const title =
        large != null && large.isConnected && !collapsedRef.current.has(target)
          ? large
          : layers?.titleElement;
      if (title != null) {
        focus(title);
      }
    },
    [announce, layersOf, readModality, screenPropsOf],
  );

  const onTransitionRef = useCommittedRef(onTransition);
  const report = useCallback(
    (
      phase: NavigationTransitionEvent['phase'],
      event: Omit<NavigationTransitionEvent, 'phase'>,
    ) => {
      onTransitionRef.current?.({phase, ...event});
    },
    [onTransitionRef],
  );

  // ---------------------------------------------------------------------------
  // Prototype flip timings
  // ---------------------------------------------------------------------------

  /** This stack's own card for `key` (a stack nested in a screen has cards too). */
  const cardElementOf = useCallback(
    (key: string): Element | null =>
      [...(cardsRef.current?.children ?? [])].find(
        card => card.getAttribute('data-navigation-screen') === key,
      ) ?? null,
    [],
  );
  /** This stack's own bar layer for `key`, when one renders. */
  const barElementOf = useCallback(
    (key: string): Element | null =>
      [...(containerRef.current?.firstElementChild?.children ?? [])].find(
        bar => bar.getAttribute('data-navigation-bar') === key,
      ) ?? null,
    [],
  );
  /** Pays the pending style and layout work now, in this task. */
  const forceStyleAndLayout = useCallback(() => {
    const root = containerRef.current?.ownerDocument.documentElement;
    root?.getBoundingClientRect();
    void root?.offsetHeight;
  }, []);
  /**
   * The one flip of every prototype timing: it sets or removes `inert` on
   * each screen's card and bar, then pays the style and layout work, so
   * the flip's whole cost falls, and is timed, in this task.
   */
  const flipScreens = useCallback(
    (screens: ReadonlyArray<{key: string; inert: boolean}>) => {
      const start = performance.now();
      for (const {key, inert} of screens) {
        cardElementOf(key)?.toggleAttribute('inert', inert);
        barElementOf(key)?.toggleAttribute('inert', inert);
      }
      forceStyleAndLayout();
      trace({type: 'flip', at: start, end: performance.now(), screens});
    },
    [cardElementOf, barElementOf, forceStyleAndLayout, trace],
  );
  const setGuard = useCallback(
    (on: boolean) => {
      const wasOn = guardActiveRef.current;
      guardActiveRef.current = on;
      if (guardRef.current != null) {
        guardRef.current.hidden = !on;
      }
      if (wasOn && !on) {
        trace({type: 'guard-off', at: performance.now()});
      }
    },
    [trace],
  );
  const setAriaHidden = useCallback(
    (key: string, hidden: boolean) => {
      const card = cardElementOf(key);
      if (hidden) {
        card?.setAttribute('aria-hidden', 'true');
      } else {
        card?.removeAttribute('aria-hidden');
      }
    },
    [cardElementOf],
  );
  /**
   * Each screen's `inert` by its place, as the cards' own `inert` does as
   * shipped, except the screens of `busy`, a running change.
   */
  const syncInertAtRest = useCallback(
    (current: ViewState, busy: Transition | null) => {
      const restTop =
        current.leaving == null ? (current.models.at(-1)?.key ?? 'root') : null;
      const sync = (element: Element, key: string | null) => {
        if (
          key == null ||
          (busy != null && (key === busy.top || key === busy.under))
        ) {
          return;
        }
        element.toggleAttribute('inert', key !== restTop);
      };
      for (const card of cardsRef.current?.children ?? []) {
        sync(card, card.getAttribute('data-navigation-screen'));
      }
      for (const bar of containerRef.current?.firstElementChild?.children ??
        []) {
        sync(bar, bar.getAttribute('data-navigation-bar'));
      }
    },
    [],
  );

  // The committed view, and the back fade that follows it, for the effect
  // below. They sync at each commit, so only a new transition restarts it.
  const transitionInputsRef = useRef({view, fadeBack});
  useLayoutEffect(() => {
    transitionInputsRef.current = {view, fadeBack};
  });
  // Runs the transition the last path change asked for. It drives the
  // screens' and bars' compositor animators, the system it syncs.
  useLayoutEffect(() => {
    const {view, fadeBack} = transitionInputsRef.current;
    const transition = view.transition;
    readClearBars();
    if (transition.kind === 'none') {
      // Settle every screen where it rests.
      view.models.forEach((model, index) => {
        settle(model.key, index === view.models.length - 1 ? 'top' : 'covered');
      });
      backControl.animator.set({opacity: 1});
      backChevron.animator.set({opacity: 1});
      return;
    }
    const event = {
      kind: transition.kind,
      cause: transition.cause ?? 'path',
      isCut: transition.cut === true,
      depth: view.models.length - 1,
    };
    if (transition.cut === true) {
      // A cut lands at rest in this commit: nothing travels, dims or fades.
      runningRef.current = {id: transition.id, done: true};
      releaseRef.current = null;
      if (stackOwnsInert) {
        syncInertAtRest(view, null);
      }
      report('start', event);
      report('settle', event);
      view.models.forEach((model, index) => {
        settle(model.key, index === view.models.length - 1 ? 'top' : 'covered');
      });
      backControl.animator.set({opacity: 1});
      backChevron.animator.set({opacity: 1});
      const keepsCallerFocus =
        transition.keepFocus === true &&
        focusIsIn(
          transition.kind === 'push' ? transition.top : transition.under,
        );
      if (!keepsCallerFocus) {
        if (transition.kind === 'push') {
          focusAfter('push', transition.top, undefined, transition.focusTarget);
        } else if (transition.under != null) {
          pendingFocusRef.current = {
            popped: transition.top,
            revealed: transition.under,
            focusTarget: transition.focusTarget,
          };
        }
      }
      return;
    }
    const {top, under} = transition;
    const id = transition.id;
    const previous = runningRef.current;
    const wasRunning = previous != null && !previous.done;
    runningRef.current = {id, done: false};
    const release = releaseRef.current;
    releaseRef.current = null;
    pendingFocusRef.current = null;
    if (release != null) {
      report('swipe-commit', event);
    }
    report('start', event);
    // The platform already animated this traversal: the stack applies it at
    // once, so the screen does not move twice.
    if (release == null && platformTraversal.take()) {
      runningRef.current = {id, done: true};
      if (stackOwnsInert) {
        syncInertAtRest(view, null);
      }
      report('settle', event);
      if (transition.kind === 'pop') {
        setView(current =>
          current.transition.id === id ? {...current, leaving: null} : current,
        );
        if (under != null) {
          settle(under, 'top');
          pendingFocusRef.current = {
            popped: top,
            revealed: under,
            focusTarget: transition.focusTarget,
          };
        }
      } else {
        if (under != null) {
          settle(under, 'covered');
        }
        settle(top, 'top');
        // A same-depth push drops its old top: retained, or unmounted.
        setView(current =>
          current.transition.id === id && current.replaced != null
            ? withOrder({
                ...current,
                replaced: null,
                retained: keepRetained(
                  current.retained,
                  [current.replaced],
                  retainLimitRef.current,
                  current.evicted,
                ),
              })
            : current,
        );
        focusAfter('push', top, undefined, transition.focusTarget);
      }
      backControl.animator.set({opacity: 1});
      backChevron.animator.set({opacity: 1});
      return;
    }
    // Prototype flip timings: from the change's first commit a guard keeps
    // input off both screens, the screen going away leaves the
    // accessibility tree, and focus rests on the stack's region.
    const goingAway = transition.kind === 'push' ? under : top;
    if (stackOwnsInert) {
      if (goingAway != null) {
        setAriaHidden(goingAway, true);
      }
      // A retained or prepared new top keeps its bar `inert` with it.
      if (
        transition.kind === 'push' &&
        cardElementOf(top)?.hasAttribute('inert') === true
      ) {
        barElementOf(top)?.toggleAttribute('inert', true);
      }
      setGuard(true);
      const container = containerRef.current;
      if (
        container != null &&
        transition.keepFocus !== true &&
        isFocusLost(container)
      ) {
        container.focus({preventScroll: true});
        trace({type: 'focus', at: performance.now(), target: 'region'});
      }
    }
    if (onTraceRef.current != null) {
      const start = performance.now();
      forceStyleAndLayout();
      const end = performance.now();
      trace({
        type: 'commit',
        at: start,
        layoutMs: end - start,
        kind: event.kind,
      });
      if (!stackOwnsInert) {
        // As shipped, this commit's own style work carries its flips.
        trace({
          type: 'flip',
          at: start,
          end,
          screens:
            transition.kind === 'push'
              ? [
                  ...(under == null ? [] : [{key: under, inert: true}]),
                  {key: top, inert: false},
                ]
              : [{key: top, inert: true}],
        });
      }
    }
    const at = performance.now();
    let promise: Promise<boolean>;
    if (transition.kind === 'push') {
      if (!wasRunning) {
        setProgress(1, top, under);
      } else {
        // The covered screen continues from where it is; the new one (just
        // mounted, at rest) starts off screen as any push does.
        const values = layersAt(
          1,
          cardsRef.current?.clientWidth ?? 0,
          writingDirection(containerRef.current),
        );
        layersOf(top)?.card?.set({x: values.topX});
        layersOf(top)?.bar?.set({x: values.topX});
      }
      promise = animateProgress(
        0,
        top,
        under,
        springs.navigationPush,
        wasRunning ? undefined : programmaticVelocity('push'),
        false,
        'ride',
      );
      fadeBack('push', under);
    } else if (release != null) {
      promise = animateProgress(
        1,
        top,
        under,
        springs.navigationInteractivePopFinish,
        release.velocity,
        true,
        'rest',
        at,
      );
      fadeBack('pop', under, true);
    } else {
      if (!wasRunning) {
        setProgress(0, top, under, 'ride');
      }
      promise = animateProgress(
        1,
        top,
        under,
        springs.navigationPop,
        wasRunning ? undefined : programmaticVelocity('pop'),
        false,
        'ride',
      );
      fadeBack('pop', under);
    }
    // Prototype flip timings: all of the change's flips, in one task. A pop
    // lifts the screen it reveals; the leaving one unmounts with no flip.
    let flipped = !stackOwnsInert;
    const runFlips = () => {
      if (flipped) {
        return;
      }
      flipped = true;
      if (transition.kind === 'push') {
        flipScreens([
          ...(under == null ? [] : [{key: under, inert: true}]),
          {key: top, inert: false},
        ]);
        setAriaHidden(top, false);
        setGuard(false);
        if (transition.keepFocus !== true || !focusIsIn(top)) {
          focusAfter('push', top, undefined, transition.focusTarget);
          trace({type: 'focus', at: performance.now(), target: 'screen'});
        }
      } else if (under != null) {
        flipScreens([{key: under, inert: false}]);
      }
    };
    // A pop's revealed screen takes input once the pop looks done: the
    // leaving card within one CSS pixel of its rest.
    const releasePopInput = () => {
      if (!guardActiveRef.current || under == null) {
        return;
      }
      setAriaHidden(under, false);
      setGuard(false);
      if (transition.keepFocus !== true || !focusIsIn(under)) {
        focusAfter('pop', top, under, transition.focusTarget);
        trace({type: 'focus', at: performance.now(), target: 'screen'});
      }
    };
    const handle = topHandleRef.current;
    const curve = handle?.curve('x') ?? null;
    if (handle != null && curve != null && onTraceRef.current != null) {
      // The planned moment the moving card comes within one CSS pixel of
      // its rest, on the curve the animator plays.
      const end = curve.at(curve.duration);
      let doneS = 0;
      while (doneS < curve.duration && Math.abs(curve.at(doneS) - end) > 1) {
        doneS += 0.001;
      }
      void handle.started.then(startedAt => {
        if (runningRef.current?.id === id) {
          trace({
            type: 'looks-done',
            at: startedAt + doneS * 1000,
            startedAt,
            offsetMs: doneS * 1000,
          });
        }
      });
    }
    const movingCard = cardElementOf(top);
    const win = containerRef.current?.ownerDocument.defaultView;
    if (
      movingCard != null &&
      win != null &&
      !wasRunning &&
      release == null &&
      (onTraceRef.current != null || stackOwnsInert)
    ) {
      const width = cardsRef.current?.clientWidth ?? 0;
      const direction = writingDirection(containerRef.current);
      const restP = transition.kind === 'push' ? 0 : 1;
      const fromX = layersAt(1 - restP, width, direction).topX;
      const toX = layersAt(restP, width, direction).topX;
      const shownX = () => {
        const translate = win.getComputedStyle(movingCard).translate;
        return translate === 'none' || translate === ''
          ? 0
          : Number.parseFloat(translate);
      };
      const isCurrent = () =>
        runningRef.current?.id === id && runningRef.current.done !== true;
      const deadline = at + 3000;
      // The first frame in which the moving card is within one CSS pixel of
      // its rest: the change is visually done. In A a pop's revealed screen
      // takes input there; the trace follows that work, in the same frame.
      const watchVisuallyDone = (time: number) => {
        if (!isCurrent()) {
          return;
        }
        if (Math.abs(shownX() - toX) > 1) {
          win.requestAnimationFrame(watchVisuallyDone);
          return;
        }
        if (flipTiming === 'first-task') {
          runFlips();
          if (transition.kind === 'pop') {
            releasePopInput();
          }
        }
        trace({type: 'visually-done', at: time});
      };
      const watchFirstFrame = (time: number) => {
        if (!isCurrent()) {
          return;
        }
        const x = shownX();
        if (Math.abs(x - fromX) <= 0.5) {
          if (time < deadline) {
            win.requestAnimationFrame(watchFirstFrame);
          }
          return;
        }
        trace({
          type: 'first-frame',
          at: time,
          travel: toX === fromX ? 1 : (x - fromX) / (toX - fromX),
        });
        if (flipTiming === 'first-task') {
          // A message from this frame callback runs as a task after the
          // frame's rendering.
          const channel = new MessageChannel();
          channel.port1.onmessage = () => {
            channel.port1.close();
            if (isCurrent()) {
              runFlips();
            }
          };
          channel.port2.postMessage(null);
        }
        win.requestAnimationFrame(watchVisuallyDone);
      };
      win.requestAnimationFrame(watchFirstFrame);
    }
    void promise.then(finished => {
      if (runningRef.current?.id !== id) {
        return;
      }
      runningRef.current = {id, done: true};
      if (!finished) {
        return;
      }
      trace({type: 'settle', at: performance.now()});
      // Prototype flip timings: the settle's flips, and any that a missed
      // first frame left for it.
      runFlips();
      if (transition.kind === 'pop') {
        releasePopInput();
      }
      report('settle', event);
      if (transition.kind === 'pop') {
        setView(current =>
          current.transition.id === id
            ? withOrder({
                ...current,
                leaving: null,
                retained:
                  current.leaving == null
                    ? current.retained
                    : keepRetained(
                        current.retained,
                        [current.leaving],
                        retainLimitRef.current,
                        current.evicted,
                      ),
                evicted: current.evicted.filter(key =>
                  current.models.some(model => model.key === key),
                ),
              })
            : current,
        );
        if (under != null) {
          settle(under, 'top');
          if (transition.keepFocus !== true || !focusIsIn(under)) {
            pendingFocusRef.current = {
              popped: top,
              revealed: under,
              focusTarget: transition.focusTarget,
            };
          }
        }
      } else {
        if (under != null) {
          // The covered screen keeps its place under the top one.
          layersOf(under)?.card?.set({opacity: 1});
        }
        // A same-depth push drops its old top: retained, or unmounted.
        setView(current =>
          current.transition.id === id && current.replaced != null
            ? withOrder({
                ...current,
                replaced: null,
                retained: keepRetained(
                  current.retained,
                  [current.replaced],
                  retainLimitRef.current,
                  current.evicted,
                ),
              })
            : current,
        );
        if (transition.keepFocus !== true || !focusIsIn(top)) {
          focusAfter('push', top, undefined, transition.focusTarget);
        }
      }
    });
    // Only a new transition restarts this; the stack drives the layers
    // imperatively.
  }, [
    view.transition.id,
    report,
    animateProgress,
    focusAfter,
    focusIsIn,
    platformTraversal,
    layersOf,
    readClearBars,
    setProgress,
    settle,
    backControl.animator,
    backChevron.animator,
    trace,
    onTraceRef,
    setGuard,
    setAriaHidden,
    forceStyleAndLayout,
    flipScreens,
    cardElementOf,
    barElementOf,
    syncInertAtRest,
    flipTiming,
    stackOwnsInert,
  ]);

  // Prototype flip timings: outside a running change, each screen's `inert`
  // follows its place, as the cards' own `inert` does as shipped. The
  // screens of a running change are its own to flip.
  useLayoutEffect(() => {
    if (!stackOwnsInert) {
      return;
    }
    const running = runningRef.current;
    syncInertAtRest(
      view,
      running != null && !running.done ? view.transition : null,
    );
  });

  // As shipped, a pop lifts the screen it reveals in the commit that drops
  // the leaving one: the trace times that commit's style work.
  const leavingSeenRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const was = leavingSeenRef.current;
    leavingSeenRef.current = view.leaving?.key ?? null;
    if (
      stackOwnsInert ||
      onTraceRef.current == null ||
      was == null ||
      view.leaving != null
    ) {
      return;
    }
    const revealed = view.models.at(-1)?.key;
    const start = performance.now();
    forceStyleAndLayout();
    trace({
      type: 'flip',
      at: start,
      end: performance.now(),
      screens: revealed == null ? [] : [{key: revealed, inert: false}],
    });
  }, [
    view.leaving,
    view.models,
    stackOwnsInert,
    onTraceRef,
    forceStyleAndLayout,
    trace,
  ]);

  // The pop's focus return, after the commit that dropped the leaving screen
  // (the DOM's focus, the system this effect drives).
  useLayoutEffect(() => {
    const pending = pendingFocusRef.current;
    if (view.leaving == null && pending != null) {
      pendingFocusRef.current = null;
      focusAfter('pop', pending.popped, pending.revealed, pending.focusTarget);
    }
  }, [view.leaving, focusAfter]);

  // ---------------------------------------------------------------------------
  // API
  // ---------------------------------------------------------------------------

  // The committed path and callback, synced at each commit. `push` and `pop`
  // build the next path from what the screen shows, never from a render
  // React discards.
  const pathRef = useRef(path);
  const onPathChangeRef = useRef(onPathChange);
  useLayoutEffect(() => {
    pathRef.current = path;
    onPathChangeRef.current = onPathChange;
  });
  const getKeyRef = useCommittedRef(getKey);
  const renderScreenRef = useCommittedRef(renderScreen);

  // A change through the API: a cut marks its path for the derivation.
  const change = useCallback(
    (
      next: T[],
      options?: NavigationChangeOptions,
      cause: NavigationTransitionCause = 'api',
    ) => {
      causePaths.set(next, cause);
      if (options?.transition === 'cut') {
        cutPaths.add(next);
      }
      const focus = options?.focus;
      if (focus === 'keep') {
        keepFocusPaths.add(next);
      } else if (focus != null && typeof focus === 'object') {
        focusTargetPaths.set(next, focus);
      }
      onPathChangeRef.current(next);
    },
    [cutPaths, keepFocusPaths, focusTargetPaths, causePaths],
  );
  // An entry's screen key, for retention and preparation (null without
  // `getKey`).
  const keyOf = useCallback(
    (entry: T): string | null => {
      const read = getKeyRef.current;
      return read == null
        ? null
        : `screen-${read(entry, pathRef.current.length)}`;
    },
    [getKeyRef],
  );

  const api = useMemo<NavigationStackApi<T>>(
    () => ({
      push: (entry, options) => {
        const last = lastActivationRef.current;
        const source =
          options?.source !== undefined
            ? options.source
            : last != null && performance.now() - last.at < 1000
              ? last.target
              : null;
        pendingSourceRef.current = source;
        change([...pathRef.current, entry], options);
      },
      pop: options => {
        if (pathRef.current.length > 0) {
          change(pathRef.current.slice(0, -1), options);
        }
      },
      popToRoot: options => {
        if (pathRef.current.length > 0) {
          change([], options);
        }
      },
      depth,
      evict: entry => {
        const key = keyOf(entry);
        if (key == null) {
          return;
        }
        setView(current => {
          // A screen still on the path or leaving is not retained when its
          // pop lands.
          const isLeaving =
            current.models.some(model => model.key === key) ||
            current.leaving?.key === key;
          return withOrder({
            ...current,
            retained: current.retained.filter(model => model.key !== key),
            prepared: current.prepared?.key === key ? null : current.prepared,
            evicted:
              isLeaving && !current.evicted.includes(key)
                ? [...current.evicted, key]
                : current.evicted,
          });
        });
      },
      prepare: entry => {
        const key = keyOf(entry);
        if (key == null) {
          return;
        }
        const element = renderScreenRef.current(entry, pathRef.current.length);
        // Low priority: the render never holds back input or a scroll.
        startTransition(() => {
          setView(current =>
            current.models.some(model => model.key === key) ||
            current.retained.some(model => model.key === key) ||
            current.prepared?.key === key
              ? current
              : withOrder({
                  ...current,
                  prepared: {key, element, source: null},
                }),
          );
        });
      },
      drop: () => {
        setView(current =>
          current.prepared == null
            ? current
            : withOrder({...current, prepared: null}),
        );
      },
    }),
    [depth, change, keyOf, renderScreenRef],
  );

  // The bar's back button: a pop that reports its cause.
  const back = useCallback(() => {
    if (pathRef.current.length > 0) {
      change(pathRef.current.slice(0, -1), undefined, 'back-button');
    }
  }, [change]);

  // Record the source of a push on the screen it pushed.
  useLayoutEffect(() => {
    if (view.transition.kind !== 'push') {
      return;
    }
    if (pendingSourceRef.current !== undefined) {
      sourcesRef.current.set(view.transition.top, pendingSourceRef.current);
      pendingSourceRef.current = undefined;
    }
  }, [view.transition]);

  // The control a push starts from: the last click or key press in the stack,
  // from the container's own capture handlers. A press on a control's label or
  // icon remembers the control itself.
  const rememberActivation = useCallback((event: SyntheticEvent) => {
    // A transition this click or key starts runs in its task: React commits
    // it before the task ends, and the next task clears the mark. A click
    // from script commits after window.event is restored. The mark still
    // sees that task.
    inputTaskRef.current = true;
    const view = containerRef.current?.ownerDocument.defaultView;
    view?.setTimeout(() => {
      inputTaskRef.current = false;
    }, 0);
    const {target} = event;
    if (isElement(target)) {
      // The scroller is focusable while it overflows, but it is not a
      // control. After a push from its plain content, the pop focuses the
      // title.
      const control = target.closest(FOCUSABLE_CONTROL);
      const isScreenScroller =
        control?.parentElement?.hasAttribute('data-navigation-screen') === true;
      lastActivationRef.current = {
        target: control != null && !isScreenScroller ? control : target,
        at: performance.now(),
      };
    }
  }, []);
  // Prototype flip timings: Tab from the region enters neither screen while
  // the guard is up.
  const onKeyDownCapture = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (guardActiveRef.current && event.key === 'Tab') {
        event.preventDefault();
      }
      rememberActivation(event);
    },
    [rememberActivation],
  );

  // ---------------------------------------------------------------------------
  // Back swipes
  // ---------------------------------------------------------------------------

  const canPop = depth > 0 && view.leaving == null;
  // What the touch layer (NavigationStackTouch.ts) moves: the swipes read
  // and drive the stack through this, each frame's values from the latest
  // render.
  const swipeStackRef = useRef<BackSwipeStack | null>(null);
  const swipeStack: BackSwipeStack = {
    width: () => cardsRef.current?.clientWidth ?? 0,
    direction: () => writingDirection(containerRef.current),
    screens: () => {
      const top = view.models.at(-1)?.key;
      const under = view.models.at(-2)?.key;
      return top == null || under == null ? null : {top, under};
    },
    grab: (top, under, source) => {
      report('swipe-begin', {
        kind: 'pop',
        cause: source === 'edge' ? 'edge-swipe' : 'content-swipe',
        isCut: false,
        depth: pathRef.current.length - 1,
      });
      // Grab whatever is moving: the top card's presentation value is the
      // progress to continue from. A finger's move starts here.
      readClearBars();
      const width = cardsRef.current?.clientWidth ?? 0;
      const x = layersOf(top)?.card?.get('x') ?? 0;
      const direction = writingDirection(containerRef.current);
      for (const key of [top, under]) {
        const layers = layersOf(key);
        layers?.card?.stop();
        layers?.dim?.stop();
        layers?.bar?.stop();
        layers?.barDim?.stop();
        layers?.barClip?.stop();
        layers?.barClipContent?.stop();
      }
      runningRef.current = null;
      return progressFromScreen(x, width, direction);
    },
    setProgress: (p, top, under) => {
      setProgress(p, top, under);
    },
    progress: () => progressRef.current,
    release: (top, under, finish, velocity, source) => {
      const swipeEvent = {
        kind: 'pop' as const,
        cause:
          source === 'edge'
            ? ('edge-swipe' as const)
            : ('content-swipe' as const),
        isCut: false,
        depth: pathRef.current.length - 1,
      };
      const springBack = (v: number) => {
        const id = (runningRef.current?.id ?? 0) + 0.5;
        runningRef.current = {id, done: false};
        const at = performance.now();
        void animateProgress(
          0,
          top,
          under,
          // Released past its start (rubber-banded), UIKit's return.
          progressRef.current < 0
            ? springs.navigationInteractivePopReturn
            : springs.navigationInteractivePopFinish,
          v,
          true,
          'rest',
          at,
        ).then(finished => {
          if (runningRef.current?.id === id) {
            runningRef.current = {id, done: true};
          }
          if (finished) {
            settle(top, 'top');
            settle(under, 'covered');
          }
        });
      };
      if (!finish) {
        report('swipe-cancel', swipeEvent);
        springBack(velocity);
        return;
      }
      // Commit the pop; the transition it triggers continues from here at
      // the finger's speed.
      const release = {velocity};
      const before = pathRef.current;
      const next = before.slice(0, -1);
      causePaths.set(next, swipeEvent.cause);
      releaseRef.current = release;
      onPathChangeRef.current(next);
      // An app that keeps its path (guarding unsaved edits, say) gets no
      // pop. By the next frame the release is still waiting, so the cards
      // spring back where they came from.
      const win = containerRef.current?.ownerDocument.defaultView;
      win?.requestAnimationFrame(() => {
        if (releaseRef.current === release && pathRef.current === before) {
          releaseRef.current = null;
          report('swipe-cancel', swipeEvent);
          springBack(0);
        }
      });
    },
  };
  useLayoutEffect(() => {
    swipeStackRef.current = swipeStack;
  });
  useBackSwipes(containerRef, cardsRef, swipeStackRef, {
    isEnabled: canPop && isInteractivePopEnabled,
  });

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  // A retained screen pushed again keeps its place in the DOM, and so its
  // scroll; the stack layers the cards itself.
  const cardOrder = view.order;

  // A same-depth push's old top is not the new top's back target.
  const labelled = view.replaced == null ? rendered : view.models;
  const backLabelFor = (index: number) => {
    if (index === 0) {
      return null;
    }
    const previous = labelled[index - 1]?.element.props;
    // An empty title names nothing: the catalog's "Back" covers that too.
    return (
      previous?.backTitle ||
      previous?.title ||
      t('@astryx.navigationStack.back')
    );
  };
  // The top screen's back target; while a pop to the root runs, the leaving
  // screen's (its button fades out with it).
  const topBackLabel = backLabelFor(
    labelled.findIndex(model => model.key === topKey),
  );

  return (
    <NavigationStackContext.Provider value={api as NavigationStackApi}>
      <div
        ref={containerCallback}
        role="region"
        aria-label={label}
        data-testid={testId}
        tabIndex={stackOwnsInert ? -1 : undefined}
        onClickCapture={rememberActivation}
        onKeyDownCapture={onKeyDownCapture}
        {...stylex.props(styles.stack)}>
        <div
          {...stylex.props(
            styles.bar,
            barSafeArea === 'insets' && styles.barSafe,
          )}>
          {rendered.find(model => model.key === topKey)?.element.props
            .isBarHidden === true ? null : (
            <div
              aria-hidden
              {...stylex.props(
                styles.barBackground,
                barHits === 'controls' && styles.barHitsControlsOnly,
              )}
            />
          )}
          {rendered.map(model =>
            (model.key === topKey || model.key === underKey) &&
            model.element.props.isBarHidden !== true ? (
              <BarLayer
                key={model.key}
                model={model}
                registry={registry}
                isCovered={model.key !== topKey || view.leaving != null}
                stackOwnsInert={stackOwnsInert}
                barSafeArea={barSafeArea}
                barHits={barHits}
                isLargeTitleShown={
                  model.element.props.titleDisplayMode === 'large' &&
                  !collapsedTitles.has(model.key)
                }
              />
            ) : null,
          )}
          {topBackLabel != null ? (
            <BackControl
              label={topBackLabel}
              onBack={back}
              isInert={view.leaving != null}
              control={backControl.ref}
              chevron={backChevron.ref}
              barSafeArea={barSafeArea}
            />
          ) : null}
        </div>
        <div ref={cardsRef} {...stylex.props(styles.cards)}>
          {cardOrder.map(key => {
            const index = rendered.findIndex(model => model.key === key);
            if (index >= 0) {
              const model = rendered[index];
              const isTop = model.key === topKey && view.leaving == null;
              return (
                <CardLayer
                  key={key}
                  model={model}
                  registry={registry}
                  state={
                    isTop
                      ? 'top'
                      : model.key === underKey || model.key === topKey
                        ? 'covered'
                        : 'hidden'
                  }
                  layer={index + 1}
                  onPath
                  isTop={isTop}
                  isCovered={model.key !== topKey || view.leaving != null}
                  isHidden={model.key !== topKey && model.key !== underKey}
                  stackOwnsInert={stackOwnsInert}
                  awayStyle={awayStyle}
                  barSafeArea={barSafeArea}
                  onLargeTitleCollapse={onLargeTitleCollapse}
                />
              );
            }
            const model =
              view.prepared?.key === key
                ? view.prepared
                : view.retained.find(retained => retained.key === key);
            return model == null ? null : (
              <CardLayer
                key={key}
                model={model}
                registry={registry}
                state={model === view.prepared ? 'prepared' : 'hidden'}
                layer={0}
                onPath={false}
                isTop={false}
                isCovered
                isHidden
                stackOwnsInert={stackOwnsInert}
                awayStyle={awayStyle}
                barSafeArea={barSafeArea}
                onLargeTitleCollapse={onLargeTitleCollapse}
              />
            );
          })}
          {stackOwnsInert ? (
            <div
              ref={guardRef}
              aria-hidden
              hidden
              {...stylex.props(styles.guard)}
            />
          ) : null}
        </div>
      </div>
    </NavigationStackContext.Provider>
  );
}

NavigationStack.displayName = 'NavigationStack';
