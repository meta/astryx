// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drawer — a full-height side panel that floats above the page from the inline start or end edge (core Drawer).
 * @input isOpen, onOpenChange, label, children, side, experimental.isFullWidthOnMobile, hasScrim, purpose, padding;
 *   id/isHidden
 * @output With a scrim: the scrim and the panel in a modal window (on iOS the presentation host's
 *   over-full-screen presentation where a host builds it, else an RN `Modal`). Without: the panel in the nearest LayerProvider
 *   (no focus trap, the page stays interactive), or in place with no provider
 * @position Anywhere; compose DrawerHeader, the body and actions inside (core anatomy). Drawer has no close button
 *   of its own: give every drawer a visible way out (DrawerHeader's close button)
 * RN/system control: the presentation host's over-full-screen container on iOS (stacks with native sheets), else RN
 *   `Modal`, for the modal drawer (Android back as onRequestClose). No system
 *   side-sheet is exposed by RN on iOS or Android (Android's DrawerLayout is a navigation container, not an overlay
 *   with a scrim and purpose), so the panel is drawn and slid with `Animated`.
 * Width: the web-only `width` prop's default budget (400), below 640 dp at most the window less a 56 dp reveal, or the
 *   whole window with experimental.isFullWidthOnMobile. `side` is logical: `end` is the right edge in LTR.
 * Dismissal by purpose: `info` — scrim tap, Android back, VoiceOver escape; `form` — back/escape only; `required` —
 *   none (`role="alertdialog"` when modal). A non-modal drawer has no scrim, so form and info behave the same.
 * Motion: slides in from its edge; fades under Reduce Motion (useMotion, duration 0).
 */
import React from 'react';
import {Animated, ScrollView, View, useWindowDimensions} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {usePresence} from '../Dialog/internal/presence';
import {DIALOG_CONTAINER_INSET} from '../Dialog/Dialog.styles';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {baseTargetProps} from '../internal/base';
import {
  useLayerContext,
  useLayerFrame,
  useNativeBarWarning,
} from '../Layer/internal/context';
import {useWindowInsetsSnapshot, WindowInsetsRestore} from '../platform/insets';
import {spaceValue} from '../Stack/Stack.styles';
import {useAstryx} from '../theme/useAstryx';
import type {DrawerCoreProps} from './Drawer.contract';
import {useDrawerStyles} from './Drawer.styles';
import {drawerWidth} from './internal/width';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {inspectTag} from '../platform/inspect/registry';
import {OverMaterialContext} from '../internal/overMaterial';
import {ModalWindow} from '../internal/modalWindow';
import {
  useDismissedReport,
  useDismissedTransitions,
} from '../internal/dismissedReport';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type DrawerProps = DrawerCoreProps & RNBaseProps;

const NOTHING = () => undefined;

export function Drawer({
  isOpen,
  onOpenChange,
  onDismissed,
  label,
  children,
  side = 'end',
  experimental,
  hasScrim = true,
  purpose = 'info',
  padding,
  id,
  isHidden,
  ...inspected
}: DrawerProps): React.JSX.Element | null {
  // `inspected`: a delegating component's inspector tag (MobileNav hands its base props to this Drawer).
  const inspectBase = {
    ...inspectTag(inspected),
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Drawer', inspectBase);
  const styles = useDrawerStyles();
  const a = useAstryx();
  const window = useWindowDimensions();
  // The window's insets: a scrimmed drawer's Modal spans the window even inside a natively padded screen.
  const windowInsets = useWindowInsetsSnapshot();
  const insets = windowInsets.insets;
  const layer = useLayerContext();
  const key = `astryx-drawer-${React.useId()}`;
  const hidden = isHidden === true;
  const {presented, progress, reduced} = usePresence(isOpen && !hidden);

  const close = React.useCallback(() => onOpenChange(false), [onOpenChange]);
  const onEscape = purpose === 'required' ? undefined : close;
  const onScrim = purpose === 'info' ? close : undefined;
  useBackDismiss(!hasScrim && isOpen && !hidden, onEscape);

  const base = baseTargetProps(inspectBase);
  const width = drawerWidth(
    window.width,
    experimental?.isFullWidthOnMobile === true,
  );
  const step =
    padding !== undefined ? spaceValue(a, padding) : a.tokens.space.s4;
  // Physical on purpose: the insets and the slide are physical; `side` resolves against the theme's direction.
  const isRightEdge = (side === 'end') !== a.isRTL;
  const edgeInset = isRightEdge
    ? {paddingRight: insets.right}
    : {paddingLeft: insets.left};

  // `clearsBottom`: the panel ends above the app's bottom bar (a non-modal drawer in a layer, `ClearedLayer`), so its
  // content needs no safe-area padding of its own there.
  const content = (clearsBottom: boolean) => (
    <SurfaceContent inset={padding ?? DIALOG_CONTAINER_INSET}>
      <ScrollView
        {...KEYBOARD_PERSIST_TAPS}
        style={styles.body.fill}
        contentContainerStyle={[
          padding !== undefined ? {padding: step} : styles.body.padding,
          {paddingBottom: step + (clearsBottom ? 0 : insets.bottom)},
        ]}>
        {children}
      </ScrollView>
    </SurfaceContent>
  );

  // onDismissed without a window (the in-page drawer): once per presentation, as its exit ends after a close
  // (internal/dismissedReport); with a scrim, its window reports it (internal/modalWindow).
  const layerReport = useDismissedReport(hasScrim ? undefined : onDismissed);
  useDismissedTransitions(layerReport, presented, isOpen !== true, false);
  if (hidden) {
    return isOpen ? (
      <View {...base} style={[styles.panel.inPlace, base.style]}>
        {content(false)}
      </View>
    ) : null;
  }

  const offset = isRightEdge ? width : -width;
  const slide = reduced
    ? 0
    : progress.interpolate({inputRange: [0, 1], outputRange: [offset, 0]});
  // Reduce Motion: no slide, the panel fades with the presence progress instead.
  const motionStyle = {
    opacity: reduced ? progress : 1,
    transform: [{translateX: slide}],
  };
  const panel = (clearsTop: boolean, clearsBottom: boolean) => {
    const top = clearsTop ? 0 : insets.top;
    return (
      <Animated.View
        {...base}
        role={purpose === 'required' && hasScrim ? 'alertdialog' : 'dialog'}
        accessibilityLabel={label}
        accessibilityViewIsModal={hasScrim}
        {...(onEscape ? {onAccessibilityEscape: onEscape} : null)}
        style={[
          styles.panel.box,
          styles.panel[side],
          {width, paddingTop: top},
          edgeInset,
          motionStyle,
          base.style,
        ]}>
        {content(clearsBottom)}
      </Animated.View>
    );
  };

  if (!hasScrim) {
    return (
      <LayerDrawer
        layerKey={key}
        presented={presented}
        layer={layer}
        panel={panel}
      />
    );
  }

  return (
    <ModalWindow
      isPresented={presented}
      animation="none"
      onRequestClose={onEscape}
      {...(id !== undefined ? {testID: id} : null)}
      {...(onDismissed ? {onDismissed} : null)}>
      {/* A full-screen surface of its own: what it holds is not over a sheet's material (the context crosses portals). */}
      <OverMaterialContext.Provider value={false}>
        <WindowInsetsRestore value={windowInsets}>
          <View
            style={styles.host.fill}
            {...(id !== undefined ? {testID: `${id}-modal`} : null)}>
            <Animated.View
              {...(id !== undefined ? {testID: `${id}-scrim`} : null)}
              style={[
                styles.scrim.box,
                styles.scrim.paint,
                {opacity: progress},
              ]}
              accessible={false}
              importantForAccessibility="no"
              onStartShouldSetResponder={() => true}
              onResponderRelease={onScrim ?? NOTHING}
            />
            {panel(false, false)}
          </View>
        </WindowInsetsRestore>
      </OverMaterialContext.Provider>
    </ModalWindow>
  );
}

/** A non-modal drawer: floats in the LayerProvider (page interactive), or sits in place without one. */
type DrawerPanel = (
  clearsTop: boolean,
  clearsBottom: boolean,
) => React.ReactElement;

function LayerDrawer({
  layerKey,
  presented,
  layer,
  panel,
}: {
  layerKey: string;
  presented: boolean;
  layer: ReturnType<typeof useLayerContext>;
  panel: DrawerPanel;
}): React.JSX.Element | null {
  const styles = useDrawerStyles();
  React.useEffect(() => {
    if (!layer) {
      return;
    }
    if (presented) {
      layer.present(layerKey, () => <ClearedLayer panel={panel} />);
    } else {
      layer.dismiss(layerKey);
    }
  });
  React.useEffect(() => () => layer?.dismiss(layerKey), [layer, layerKey]);
  if (layer) {
    return null;
  }
  return presented ? (
    <View style={styles.host.inPlace}>{panel(false, false)}</View>
  ) : null;
}

/**
 * The non-modal drawer's place in the layer host: between the app's own bars (the layer frame's `clear` area: the
 * InsetsProvider `chrome` the LayerProvider reads, a transparent navigation bar over the top and a floating tab bar
 * over the bottom), as an anchored menu is, so the bars never draw over its header and close button. A modal drawer
 * covers the bars. Where no chrome reaches into the host, the panel runs to the host's edges under the safe area, as
 * before.
 */
function ClearedLayer({panel}: {panel: DrawerPanel}): React.JSX.Element {
  const styles = useDrawerStyles();
  const frame = useLayerFrame();
  const clear = frame?.clear;
  let top = 0;
  let bottom = 0;
  if (frame && clear) {
    if (clear.y > frame.safe.y + 0.5) {
      top = clear.y;
    }
    const clearBottom = frame.window.height - (clear.y + clear.height);
    if (
      clearBottom >
      frame.window.height - (frame.safe.y + frame.safe.height) + 0.5
    ) {
      bottom = clearBottom;
    }
  }
  const [placed, setPlaced] = React.useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  useNativeBarWarning('Drawer (non-modal)', placed, frame);
  const onLayout = (event: LayoutChangeEvent) => {
    const {x, y, width, height} = event.nativeEvent.layout;
    setPlaced(previous =>
      previous &&
      previous.x === x &&
      previous.y === y &&
      previous.width === width &&
      previous.height === height
        ? previous
        : {x, y, width, height},
    );
  };
  return (
    <View
      style={[styles.host.layer, {top, bottom}]}
      pointerEvents="box-none"
      onLayout={onLayout}>
      {panel(top > 0, bottom > 0)}
    </View>
  );
}
