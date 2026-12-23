// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tooltip — a short hint anchored to a trigger (core Tooltip), plus the surface behind every control's
 * `tooltip` prop (LayerProvider's TooltipHost reuses TooltipSurface; controls never import this file).
 * @input children (trigger), content, placement, alignment, delay, hideDelay, focusTrigger, touchTrigger,
 *   isEnabled, onOpenChange, isDefaultOpen, isOpen; id/isHidden
 * @output A wrapper View (the anchor) around the trigger, the words for screen readers, and the surface in the nearest
 *   LayerProvider (in place beside the trigger without one). Words: text content is offered to the library press
 *   controls inside (WrappedTooltipContext): Button, IconButton, ToggleButton and the sample
 *   trigger take it as their accessibility hint, read after their name (in the simulator inspection the hidden copy was unreachable on iOS and
 *   the trigger had no hint). While no control has claimed it (another child, or content that is not text) a
 *   VisuallyHidden copy sits at the trigger's bottom end corner, so it is read right after the trigger (VoiceOver orders by frame).
 * @position Around a control without a `tooltip` prop of its own, or any view
 * RN/system control: none fits — iOS and Android have no tooltip view RN exposes (Android's
 *   `View.tooltipText` is not bridged); drawn with the theme's inverted surface.
 * Triggers (HIG › Offering help): a mouse/pen pointer and focus show it after `delay`; leaving hides it
 *   after `hideDelay`. Touch opens nothing — no hold, and no tap under `touchTrigger` `auto` or `none` — so the
 *   trigger keeps its own tap and hold, and the words reach touch users as its accessibility hint; only
 *   `touchTrigger="always"` (a trigger whose only job is the tooltip) toggles it with a still tap.
 * Dismissal: an open tooltip holds the LayerProvider's dismiss shield, so a touch outside closes it and reaches nothing
 *   under it, when it opened by focus, a tap, `isDefaultOpen` or `isOpen`. One a pointer's hover opened
 *   holds none: on iOS the hover is hit-tested like a touch (RCTSurfacePointerHandler), so a full-window shield under
 *   the pointer took the hover from the trigger, which then heard a pointer leave and hid it on the next move (found
 *   by the engine's iPad hover work). It closes when the pointer leaves, and any touch still closes it (the layer's
 *   touch listener) without being swallowed: a click goes to what it lands on, the trigger included, as on the web.
 * Composition: raw touch events on the wrapper (only for `always`), so children need no change.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  GestureResponderEvent,
  HostInstance,
  LayoutChangeEvent,
  PointerEvent,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  WrappedTooltipContext,
  type WrappedTooltipWords,
} from '../internal/tooltip';
import {
  useLayerContext,
  useLayerFrame,
  toHost,
} from '../Layer/internal/context';
import {AstryxContext} from '../theme/internal/state';
import {inPresenterTheme} from '../Popover/internal/anchored';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {
  type Rect,
  type TooltipAlignment,
  type TooltipPlacement,
} from './internal/place';
import {TooltipSurface} from './internal/TooltipSurface';
import {TOOLTIP_CONTRACT, type TooltipCoreProps} from './Tooltip.contract';
import {
  TOOLTIP_FOLLOW_MS,
  TOOLTIP_TOUCH_SLOP,
  useTooltipStyles,
} from './Tooltip.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {CentreTapContext} from '../internal/accessibility/activateTap';

export type TooltipProps = TooltipCoreProps & RNBaseProps;

// The doc's defaults (200 ms show, 0 ms hide), read from the generated contract rather than restated.
const DEFAULT_DELAY = Number(TOOLTIP_CONTRACT.core.delay?.default ?? 0);
const DEFAULT_HIDE_DELAY = Number(
  TOOLTIP_CONTRACT.core.hideDelay?.default ?? 0,
);

interface SurfaceProps {
  content: React.ReactNode;
  placement: TooltipPlacement;
  alignment: TooltipAlignment;
  testID?: string;
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Rendered inside the LayerProvider host: turns the window anchor into host coordinates. A trigger outside the host
 * (scrolled off the window) draws nothing — never a surface clamped to the host's edge, pointing at nothing — and says
 * so (`onPlaced`), so the tooltip holds no dismiss shield meanwhile.
 */
function LayerTooltip({
  anchor,
  onPlaced,
  ...rest
}: SurfaceProps & {
  anchor: Rect;
  onPlaced: (isOnScreen: boolean) => void;
}): React.JSX.Element | null {
  const frame = useLayerFrame();
  const isOnScreen = frame === null || overlaps(anchor, frame.window);
  React.useEffect(() => onPlaced(isOnScreen), [isOnScreen, onPlaced]);
  if (!frame || !isOnScreen) {
    return null;
  }
  // Clear of the app's bars (item 4: the safe area less the chrome), as a popover or menu is.
  return (
    <TooltipSurface
      {...rest}
      anchor={toHost(anchor, frame)}
      bounds={frame.clear ?? frame.safe}
    />
  );
}

function isPointer(event: PointerEvent): boolean {
  const type = event.nativeEvent.pointerType;
  return type === 'mouse' || type === 'pen';
}

function hasWords(content: React.ReactNode): boolean {
  return (
    content !== undefined &&
    content !== null &&
    content !== false &&
    content !== ''
  );
}

export function Tooltip({
  children,
  content,
  placement = 'above',
  alignment = 'center',
  delay = DEFAULT_DELAY,
  hideDelay = DEFAULT_HIDE_DELAY,
  focusTrigger: focusTriggerProp = 'auto',
  touchTrigger: touchTriggerProp = 'auto',
  isEnabled = true,
  onOpenChange,
  isDefaultOpen,
  isOpen,
  id,
  isHidden,
}: TooltipProps): React.JSX.Element {
  // The deprecated `never` and `tap` mean `none` and `always`.
  const focusTrigger = focusTriggerProp === 'never' ? 'none' : focusTriggerProp;
  const touchTrigger = touchTriggerProp === 'tap' ? 'always' : touchTriggerProp;
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Tooltip', inspectBase);
  const styles = useTooltipStyles();
  const layer = useLayerContext();
  const theme = React.useContext(AstryxContext);
  const key = `astryx-tooltip-${React.useId()}`;
  const anchorRef = React.useRef<HostInstance>(null);
  const [own, setOwn] = React.useState(isDefaultOpen === true);
  const [windowAnchor, setWindowAnchor] = React.useState<Rect | null>(null);
  const [localSize, setLocalSize] = React.useState({width: 0, height: 0});

  const wanted = isOpen ?? own;
  const visible = wanted && isHidden !== true && hasWords(content);
  // Whether the layered surface's trigger is inside its layer (LayerTooltip reports it); true until it says otherwise.
  const [isOnScreen, setOnScreen] = React.useState(true);
  // Text content is offered to the press controls inside as their hint; the hidden copy stays while none claims it.
  const [claims, setClaims] = React.useState(0);
  const claim = React.useCallback(() => {
    setClaims(count => count + 1);
    return () => setClaims(count => count - 1);
  }, []);
  const hintWords =
    typeof content === 'string' || typeof content === 'number'
      ? String(content)
      : '';
  const wrapped = React.useMemo<WrappedTooltipWords | null>(
    () => (isEnabled && hintWords !== '' ? {words: hintWords, claim} : null),
    [isEnabled, hintWords, claim],
  );
  const openRef = React.useRef(wanted);
  openRef.current = wanted;

  const callbacks = React.useRef({
    onOpenChange,
    controlled: isOpen !== undefined,
  });
  callbacks.current = {onOpenChange, controlled: isOpen !== undefined};
  const setOpen = React.useCallback((next: boolean) => {
    if (next === openRef.current) {
      return;
    }
    openRef.current = next;
    if (!callbacks.current.controlled) {
      setOwn(next);
    }
    callbacks.current.onOpenChange?.(next);
  }, []);

  // Timers: hover/focus show after `delay`, every hide after `hideDelay`.
  const showTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = (
    timer: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
  ) => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    timer.current = null;
  };
  // What opened it: a pointer's hover holds no dismiss shield (see Dismissal above); anything else does.
  const [byPointer, setByPointer] = React.useState(false);
  const show = React.useCallback(
    (wait: number, pointer = false) => {
      clear(hideTimer);
      clear(showTimer);
      const open = () => {
        // A hover over a tooltip already open by focus or a tap does not take its shield away.
        if (!openRef.current) {
          setByPointer(pointer);
        }
        setOpen(true);
      };
      if (wait > 0) {
        showTimer.current = setTimeout(open, wait);
      } else {
        open();
      }
    },
    [setOpen],
  );
  const hide = React.useCallback(() => {
    clear(showTimer);
    clear(hideTimer);
    if (hideDelay > 0) {
      hideTimer.current = setTimeout(() => setOpen(false), hideDelay);
    } else {
      setOpen(false);
    }
  }, [hideDelay, setOpen]);
  React.useEffect(
    () => () => {
      clear(showTimer);
      clear(hideTimer);
    },
    [],
  );

  // Touch (rules.md R9; HIG › Offering help: tooltips appear on pointer hover and keyboard focus): no touch opens a
  // tooltip — not a hold, and not a tap under `auto` — so a hold on the trigger is the trigger's own (a Button child
  // fires on release, R3) and the words reach touch users as the trigger's accessibility hint. Only `touchTrigger="always"`
  // (a trigger whose only job is the tooltip) toggles it with a still, short tap.
  const touch = React.useRef({x: 0, y: 0, moved: false, wasOpen: false});
  const tapEnabled = isEnabled && touchTrigger === 'always';
  const onTouchStart = (event: GestureResponderEvent) => {
    const t = touch.current;
    t.moved = (event.nativeEvent.touches?.length ?? 1) > 1;
    t.x = event.nativeEvent.pageX;
    t.y = event.nativeEvent.pageY;
    t.wasOpen = openRef.current;
  };
  const onTouchMove = (event: GestureResponderEvent) => {
    const t = touch.current;
    if (
      Math.hypot(event.nativeEvent.pageX - t.x, event.nativeEvent.pageY - t.y) >
      TOOLTIP_TOUCH_SLOP
    ) {
      t.moved = true;
    }
  };
  const onTouchEnd = () => {
    const t = touch.current;
    if (t.moved) {
      return;
    }
    if (t.wasOpen) {
      setOpen(false);
    } else {
      clear(hideTimer);
      setOpen(true);
    }
  };
  const onTouchCancel = () => {
    touch.current.moved = true;
  };

  // Any open tooltip holds the layer's dismiss shield: a touch outside closes it and goes nowhere else,
  // so the control under a shown tooltip never fires (M2: a tap on "Copy code" under an open tooltip copied the code).
  // The shield is held once per opening: if a controlling parent keeps it open after the dismissing touch, the shield
  // is released (the page is never left untouchable) until the tooltip closes and opens again.
  const [shieldArmed, setShieldArmed] = React.useState(true);
  React.useEffect(() => {
    if (!visible) {
      setShieldArmed(true);
      setOnScreen(true);
      setByPointer(false);
    }
  }, [visible]);
  React.useEffect(() => {
    // A shown tooltip whose trigger is off the window draws nothing, so it takes no touches either (M3: it held the
    // shield from far down the page, and the next page's first tap went nowhere).
    if (!visible || !isOnScreen || !shieldArmed || !layer) {
      return undefined;
    }
    // Opened by a pointer's hover: no shield (it would take the hover from the trigger); a touch still closes it.
    const releaseShield = byPointer ? null : layer.holdDismissShield();
    const unsubscribe = layer.subscribeTouch(() => {
      setShieldArmed(false);
      setOpen(false);
    });
    return () => {
      unsubscribe();
      releaseShield?.();
    };
  }, [visible, isOnScreen, shieldArmed, byPointer, layer, setOpen]);

  // Where it points: measured in the window when it opens (in a layer), or the wrapper's own box (in place).
  // Re-measured when the trigger's own layout changes while open, and every TOOLTIP_FOLLOW_MS while shown (M3).
  const measureAnchor = React.useCallback(() => {
    anchorRef.current?.measureInWindow((x, y, width, height) =>
      setWindowAnchor(previous =>
        previous &&
        previous.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height
          ? previous
          : {x, y, width, height},
      ),
    );
  }, []);
  React.useEffect(() => {
    if (!visible || !layer) {
      return undefined;
    }
    measureAnchor();
    // While shown it follows its trigger (an ancestor's scroll moves it without a layout).
    const follow = setInterval(measureAnchor, TOOLTIP_FOLLOW_MS);
    return () => clearInterval(follow);
  }, [visible, layer, measureAnchor]);
  const onLayout = (event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setLocalSize(previous =>
      previous.width === width && previous.height === height
        ? previous
        : {width, height},
    );
    if (visible && layer) {
      measureAnchor();
    }
  };

  const surfaceTestID = id !== undefined ? `${id}-surface` : undefined;
  React.useEffect(() => {
    if (!layer) {
      return undefined;
    }
    if (visible && windowAnchor) {
      layer.present(key, () =>
        inPresenterTheme(
          theme,
          <LayerTooltip
            anchor={windowAnchor}
            onPlaced={setOnScreen}
            content={content}
            placement={placement}
            alignment={alignment}
            {...(surfaceTestID !== undefined ? {testID: surfaceTestID} : null)}
          />,
        ),
      );
    } else {
      layer.dismiss(key);
    }
    return undefined;
  }, [
    layer,
    key,
    visible,
    windowAnchor,
    content,
    placement,
    alignment,
    surfaceTestID,
    theme,
  ]);
  React.useEffect(() => () => layer?.dismiss(key), [layer, key]);

  // An opener-on-touch ancestor (a Popover around this) still needs the centre tap.
  const keepsCentreTap = React.useContext(CentreTapContext);
  const base = baseTargetProps(inspectBase);
  const triggers = isEnabled
    ? {
        onPointerEnter: (event: PointerEvent) =>
          isPointer(event) && show(delay, true),
        onPointerLeave: (event: PointerEvent) => isPointer(event) && hide(),
        ...(focusTrigger !== 'none'
          ? {onFocus: () => show(delay), onBlur: hide}
          : null),
        ...(tapEnabled
          ? {onTouchStart, onTouchMove, onTouchEnd, onTouchCancel}
          : null),
      }
    : null;

  return (
    <View
      {...base}
      ref={withInspectRef(base, anchorRef)}
      onLayout={onLayout}
      {...triggers}>
      <WrappedTooltipContext.Provider value={wrapped}>
        <CentreTapContext.Provider value={keepsCentreTap || tapEnabled}>
          {children}
        </CentreTapContext.Provider>
      </WrappedTooltipContext.Provider>
      {isEnabled && hasWords(content) && (wrapped === null || claims === 0) ? (
        <View
          pointerEvents="none"
          style={styles.copy}
          {...(id !== undefined ? {testID: `${id}-words`} : null)}>
          <VisuallyHidden>{content}</VisuallyHidden>
        </View>
      ) : null}
      {visible && !layer ? (
        <TooltipSurface
          content={content}
          anchor={{x: 0, y: 0, ...localSize}}
          placement={placement}
          alignment={alignment}
          {...(surfaceTestID !== undefined ? {testID: surfaceTestID} : null)}
        />
      ) : null}
    </View>
  );
}
