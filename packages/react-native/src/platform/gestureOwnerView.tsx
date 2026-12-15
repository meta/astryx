// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Gesture owner view: the hook point by which a native host can make a library drag win against a platform gesture
 * that the JS responder system cannot outrun (iOS 26+'s content-wide back swipe on a native stack takes a
 * left-to-right touch away from a JS pan that already holds the grant; see the gesture-bridge write-up).
 *
 * The library stays dependency-free: every component whose drag starts on a "touch frame" (an Item row with swipe
 * actions, Slider, Carousel, Toast) renders that frame with the component from `GestureOwnerViewContext` and hands
 * it `owns` — the physical directions a drag that starts there is its own, from the component's live state. The
 * default component is a plain `View` that drops `owns`, so without a provider nothing changes. A native bridge
 * package (outside this library) provides a component through `GestureOwnerViewProvider` that tells the platform.
 *
 * `releasesScroll` marks a frame around a horizontal scroller (Carousel): there `owns` are the directions the
 * scroller can still scroll, and a drag the other way (a carousel at its leading edge dragged toward it) is released
 * to the navigator instead of being bounced by the scroller. A bridge may ignore it.
 *
 * Frames nest (a swipe row inside a Carousel or a doc-site strip): each frame gets its `depth`, the number of owner
 * frames around it (0 for the outermost). A provider prefers the innermost owner: the deepest frame under the touch
 * that owns the drag's direction takes it, and an enclosing frame — a `releasesScroll` scroller's included — treats
 * that direction as not its own for that touch (G2; the library's JS scrollers do the same through the protocol,
 * `useScrollGestureOwner`). A provider that ignores `depth` keeps its depth-less behaviour.
 *
 * Directions are physical, as in the gesture-ownership protocol (`right` is the finger moving toward larger x).
 * Responder- and render-model facts only; what a native provider does on a device is the provider's evidence.
 */
import React from 'react';
import {Animated, View} from 'react-native';
import type {GestureDirection} from './gestureOwner';
import type {GestureOwns, OwnerViewProps} from '../../platform/src/index';

export type OwnerViewComponent = React.ComponentType<OwnerViewProps>;

/** The default touch frame: a plain View (`owns`, `releasesScroll`, `ownsEdge` and `backGesture` are dropped). */
export function DefaultOwnerView({
  owns: _owns,
  releasesScroll: _releasesScroll,
  depth: _depth,
  ownsEdge: _ownsEdge,
  backGesture: _backGesture,
  ref,
  ...props
}: OwnerViewProps): React.JSX.Element {
  return <View ref={ref} {...props} />;
}

export const GestureOwnerViewContext =
  React.createContext<OwnerViewComponent>(DefaultOwnerView);
GestureOwnerViewContext.displayName = 'AstryxGestureOwnerViewContext';

const FrameDepthContext = React.createContext(0);
FrameDepthContext.displayName = 'AstryxGestureOwnerFrameDepth';
const depthFrames = new WeakMap<OwnerViewComponent, OwnerViewComponent>();

/** The provided frame with its nesting depth: it passes `depth` and gives its children depth + 1 (created once). */
function framedWithDepth(component: OwnerViewComponent): OwnerViewComponent {
  let framed = depthFrames.get(component);
  if (!framed) {
    const Frame = component;
    framed = function OwnerFrame({
      children,
      ...props
    }: OwnerViewProps): React.JSX.Element {
      const depth = React.useContext(FrameDepthContext);
      return (
        <Frame {...props} depth={depth}>
          <FrameDepthContext.Provider value={depth + 1}>
            {children}
          </FrameDepthContext.Provider>
        </Frame>
      );
    };
    depthFrames.set(component, framed);
  }
  return framed;
}

/** The touch-frame component for this subtree (`DefaultOwnerView` outside every provider). */
export function useOwnerViewComponent(): OwnerViewComponent {
  return React.useContext(GestureOwnerViewContext);
}

/** What an owning component renders its frame with: the provided component, handed its nesting `depth`. */
export function useOwnerFrameComponent(): OwnerViewComponent {
  return framedWithDepth(useOwnerViewComponent());
}

const animatedFrames = new WeakMap<
  OwnerViewComponent,
  React.ComponentType<Animated.AnimatedProps<OwnerViewProps>>
>();

/** The touch-frame component as an Animated component (one per provided component, created once). */
export function useAnimatedOwnerViewComponent(): React.ComponentType<
  Animated.AnimatedProps<OwnerViewProps>
> {
  const component = useOwnerFrameComponent();
  let animated = animatedFrames.get(component);
  if (!animated) {
    animated = Animated.createAnimatedComponent(
      component,
    ) as unknown as React.ComponentType<Animated.AnimatedProps<OwnerViewProps>>;
    animatedFrames.set(component, animated);
  }
  return animated;
}

/** Provides the touch-frame component (a native bridge's) to its subtree. */
export function GestureOwnerViewProvider({
  component,
  children,
}: {
  component: OwnerViewComponent;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <GestureOwnerViewContext.Provider value={component}>
      {children}
    </GestureOwnerViewContext.Provider>
  );
}

export const NO_OWNS: GestureOwns = Object.freeze({});
const DIRECTIONS: readonly GestureDirection[] = ['left', 'right', 'up', 'down'];

/** `owns` read from a `canHandle(direction)` predicate (the protocol's question, asked for all four directions). */
export function ownsFrom(
  canHandle: (direction: GestureDirection) => boolean,
): GestureOwns {
  const owns: {[key in GestureDirection]?: boolean} = {};
  for (const direction of DIRECTIONS) {
    if (canHandle(direction)) {
      owns[direction] = true;
    }
  }
  return owns;
}

/** Stable identity for equal `owns` (so a frame does not re-render native props for an unchanged value). */
export function useStableOwns(owns: GestureOwns): GestureOwns {
  const last = React.useRef(owns);
  const same = DIRECTIONS.every(
    direction =>
      (last.current[direction] === true) === (owns[direction] === true),
  );
  if (!same) {
    last.current = owns;
  }
  return last.current;
}

/** A horizontal scroller's `owns`: the physical directions it can still scroll (LTR: dragging right scrolls back). */
export function scrollOwns({
  canScrollPrev,
  canScrollNext,
  isRTL,
}: {
  canScrollPrev: boolean;
  canScrollNext: boolean;
  isRTL: boolean;
}): GestureOwns {
  const back: GestureDirection = isRTL ? 'left' : 'right';
  const forward: GestureDirection = isRTL ? 'right' : 'left';
  return ownsFrom(
    direction =>
      (direction === back && canScrollPrev) ||
      (direction === forward && canScrollNext),
  );
}

// The platform layer's declarations: the names stay exported here for one build.
export type {GestureOwns, OwnerViewProps} from '../../platform/src/index';
