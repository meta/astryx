// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HoverCard — a richer card of related content shown from a trigger (core HoverCard).
 * @input children (the trigger), content, placement, alignment, delay, hideDelay, focusTrigger, touchTrigger,
 *   isEnabled, label, onOpenChange, isDefaultOpen, isOpen; id/isHidden
 * @output A wrapper View around the trigger (the anchor; text children become words with a dashed underline) and the
 *   card in the nearest LayerProvider (in place without one); while a screen reader runs, the card's content sits in
 *   the flow right after the trigger instead
 * @position Around a link, a name or a short phrase
 * RN/system control: none fits — iOS and Android have no hover card; touch screens have no hover. Drawn as Popover's
 *   floating surface in B04's layer.
 * Touch behaviour (declared, core `touchTrigger`): touch screens have no hover, so a tap is the trigger —
 *   `auto`: a tap opens it unless the trigger performs an action of its own (a press target inside claims the touch
 *   first through RN's bubbling responder, as Tooltip does); `always`: always; `none`: never. A tap-opened card closes on
 *   a tap outside it (under a LayerProvider) or a second tap on the trigger. A mouse/pen pointer opens it after
 *   `delay` and leaving the trigger and the card hides it after `hideDelay`; focus opens it per focusTrigger.
 * Screen readers: hover and the tap are gestures a screen-reader user cannot aim at hidden content, so while one
 *   runs (useScreenReaderEnabled) the content is shown in place after the trigger, and nothing floats. The card
 *   (floating or in the flow) is role dialog when `label` names it, else a group; the name is its first element, a
 *   visually hidden Text (a container label names nothing in RN, A §4.2).
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {GestureResponderEvent, PointerEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {baseTargetProps} from '../internal/base';
import {CentreTapContext} from '../internal/accessibility/activateTap';
import {useLayerContext} from '../Layer/internal/context';
import {SurfaceName} from '../Dialog/internal/SurfaceName';
import {
  FloatingSurface,
  useAnchor,
  useLayerPresentation,
  useOutsideDismiss,
} from '../Popover/internal/anchored';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {TOOLTIP_TOUCH_SLOP} from '../Tooltip/Tooltip.styles';
import {textRamp, textStyle} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {
  HOVER_CARD_CONTRACT,
  type HoverCardCoreProps,
} from './HoverCard.contract';
import {
  useHoverCardStyles,
  useHoverCardSurfaceStyles,
} from './HoverCard.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type HoverCardProps = HoverCardCoreProps & RNBaseProps;

// The doc's defaults (300 ms show, 200 ms hide), read from the generated contract rather than restated.
const DEFAULT_DELAY = Number(HOVER_CARD_CONTRACT.core.delay?.default ?? 0);
const DEFAULT_HIDE_DELAY = Number(
  HOVER_CARD_CONTRACT.core.hideDelay?.default ?? 0,
);

type Timer = ReturnType<typeof setTimeout> | null;

function isPointer(event: PointerEvent): boolean {
  const type = event.nativeEvent.pointerType;
  return type === 'mouse' || type === 'pen';
}

function hasContent(content: React.ReactNode): boolean {
  return (
    content !== undefined &&
    content !== null &&
    content !== false &&
    content !== ''
  );
}

export function HoverCard({
  children,
  content,
  placement = 'above',
  alignment = 'center',
  delay = DEFAULT_DELAY,
  hideDelay = DEFAULT_HIDE_DELAY,
  focusTrigger: focusTriggerProp = 'auto',
  touchTrigger: touchTriggerProp = 'auto',
  isEnabled = true,
  label,
  onOpenChange,
  isDefaultOpen,
  isOpen,
  id,
  isHidden,
}: HoverCardProps): React.JSX.Element {
  // The deprecated `never` and `tap` mean `none` and `always`.
  const focusTrigger = focusTriggerProp === 'never' ? 'none' : focusTriggerProp;
  const touchTrigger = touchTriggerProp === 'tap' ? 'always' : touchTriggerProp;
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('HoverCard', inspectBase);
  const styles = useHoverCardStyles();
  const paint = useHoverCardSurfaceStyles();
  const a = useAstryx();
  const layer = useLayerContext();
  const isScreenReader = useScreenReaderEnabled();
  const key = `astryx-hover-card-${React.useId()}`;

  const [own, setOwn] = React.useState(isDefaultOpen === true);
  const [focusShown, setFocusShown] = React.useState(false);
  const [tapOpened, setTapOpened] = React.useState(isDefaultOpen === true);
  // Controlled: true holds it open; false holds it closed against hover, but focus on the trigger still opens it.
  const wanted = isOpen === true || (isOpen === false ? focusShown : own);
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
    if (!callbacks.current.controlled) {
      openRef.current = next;
      setOwn(next);
    }
    if (!next) {
      setTapOpened(false);
      setFocusShown(false);
    }
    callbacks.current.onOpenChange?.(next);
  }, []);

  const showTimer = React.useRef<Timer>(null);
  const hideTimer = React.useRef<Timer>(null);
  const clear = (timer: React.MutableRefObject<Timer>) => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
    }
    timer.current = null;
  };
  const show = (wait: number) => {
    clear(hideTimer);
    clear(showTimer);
    if (wait > 0) {
      showTimer.current = setTimeout(() => setOpen(true), wait);
    } else {
      setOpen(true);
    }
  };
  const hide = () => {
    clear(showTimer);
    clear(hideTimer);
    if (hideDelay > 0) {
      hideTimer.current = setTimeout(() => setOpen(false), hideDelay);
    } else {
      setOpen(false);
    }
  };
  React.useEffect(
    () => () => {
      clear(showTimer);
      clear(hideTimer);
    },
    [],
  );

  const floating = !isScreenReader;
  const visible =
    wanted && isHidden !== true && hasContent(content) && floating;
  const anchor = useAnchor(visible, layer);
  const {markInside} = useOutsideDismiss(visible && tapOpened, () =>
    setOpen(false),
  );
  useBackDismiss(visible, () => setOpen(false));

  // Touch: a still, short touch is a tap; `auto` opens only when no press target inside claimed the touch.
  const touch = React.useRef({
    x: 0,
    y: 0,
    moved: false,
    wasOpen: false,
    granted: false,
  });
  const touchEnabled = isEnabled && touchTrigger !== 'none' && floating;
  const onTouchStart = (event: GestureResponderEvent) => {
    markInside();
    touch.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
      moved: (event.nativeEvent.touches?.length ?? 1) > 1,
      wasOpen: openRef.current,
      granted: false,
    };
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
    if (!(
      touchTrigger === 'always' ||
      (touchTrigger === 'auto' && t.granted)
    )) {
      return;
    }
    if (t.wasOpen) {
      setOpen(false);
    } else {
      clear(hideTimer);
      setOpen(true);
      setTapOpened(true);
    }
  };

  const surfaceId = id !== undefined ? `${id}-card` : undefined;
  // Named by a leading hidden Text, not a container label (a container label names nothing in RN, A §4.2).
  const hasName = label !== undefined && label !== '';
  const a11y = {role: hasName ? ('dialog' as const) : ('group' as const)};
  const name = hasName ? (
    <SurfaceName
      label={label}
      testID={id !== undefined ? `${id}-name` : undefined}
    />
  ) : null;
  const card = (
    inLayer: boolean,
    rect: {x: number; y: number; width: number; height: number},
  ) => (
    <FloatingSurface
      anchor={rect}
      inLayer={inLayer}
      placement={placement}
      alignment={alignment}
      padding={a.tokens.space.s3}
      surfaceStyle={paint.surface.box}
      testID={surfaceId}
      onTouchStart={markInside}
      a11y={{
        ...a11y,
        onAccessibilityEscape: () => setOpen(false),
        onPointerEnter: (event: PointerEvent) => {
          if (isPointer(event)) {
            clear(hideTimer);
          }
        },
        onPointerLeave: (event: PointerEvent) => {
          if (isPointer(event)) {
            hide();
          }
        },
      }}>
      <SurfaceContent>
        {name}
        {content}
      </SurfaceContent>
    </FloatingSurface>
  );
  const windowAnchor = anchor.windowAnchor;
  useLayerPresentation(layer, key, visible && windowAnchor !== null, () =>
    windowAnchor ? card(true, windowAnchor) : null,
  );

  const triggers =
    isEnabled && floating
      ? {
          onPointerEnter: (event: PointerEvent) => {
            if (isPointer(event)) {
              show(delay);
            }
          },
          onPointerLeave: (event: PointerEvent) => {
            if (isPointer(event)) {
              hide();
            }
          },
          ...(focusTrigger !== 'none'
            ? {
                onFocus: () => {
                  setFocusShown(true);
                  show(delay);
                },
                onBlur: () => {
                  setFocusShown(false);
                  hide();
                },
              }
            : null),
          ...(touchEnabled
            ? {
                onTouchStart,
                onTouchMove,
                onTouchEnd,
                ...(touchTrigger === 'auto'
                  ? {
                      onStartShouldSetResponder: () => true,
                      onResponderGrant: () => {
                        touch.current.granted = true;
                      },
                    }
                  : null),
              }
            : null),
        }
      : null;

  const isText = typeof children === 'string' || typeof children === 'number';
  // An opener-on-touch ancestor (a Popover around this) still needs the centre tap.
  const keepsCentreTap = React.useContext(CentreTapContext);
  const base = baseTargetProps(inspectBase);
  return (
    <View
      {...base}
      ref={withInspectRef(base, anchor.ref)}
      style={[styles.trigger.wrapper, base.style]}
      onLayout={anchor.onLayout}
      {...triggers}>
      {isText ? (
        <Text
          style={[textStyle(a, 'body'), styles.trigger.text]}
          {...textRamp('body')}>
          {children}
        </Text>
      ) : (
        <CentreTapContext.Provider
          value={keepsCentreTap || (touchEnabled && touchTrigger === 'always')}>
          {children}
        </CentreTapContext.Provider>
      )}
      {visible && !layer ? card(false, anchor.localAnchor) : null}
      {isScreenReader && isEnabled && hasContent(content) ? (
        <View
          {...a11y}
          {...(surfaceId !== undefined ? {testID: surfaceId} : null)}
          style={[styles.surface.inFlow, paint.surface.inFlow, paint.content]}>
          <SurfaceContent>
            {name}
            {content}
          </SurfaceContent>
        </View>
      ) : null}
    </View>
  );
}
