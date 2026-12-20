// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MobileNavToggle — the hamburger button that opens and closes AppShell's mobile drawer (core MobileNavToggle).
 * @input children (custom content instead of the `menu` icon), label (default "Open navigation"); id/isHidden
 * @output Inside an AppShell below its mobile breakpoint with a drawer (side nav or `mobileNav`): an icon-only ghost
 *   button (role button, named by label, expanded = the drawer is open). Anywhere else: nothing (core renders null)
 * @position TopNav `heading`/`startContent`/`endContent`, a toolbar, the content: anywhere inside the AppShell
 * RN/system control: React Native `Pressable` with B03 Button/IconButton tables. B03 IconButton was considered: it takes
 *   no custom content and carries no expanded state (core sets aria-expanded).
 * State: B05's AppShellContext only (`isMobile`, `hasMobileNav`, `isMobileNavOpen`, `setMobileNavOpen`); no isOpen or
 *   onOpenChange of its own (core). A press toggles the drawer and records where it landed for MobileNav's side="auto".
 */
import React from 'react';
import {View, useWindowDimensions} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {GestureResponderEvent, HostInstance} from 'react-native';
import {
  useAppShell,
  type AppShellContextValue,
} from '../AppShell/internal/context';
import {BUTTON_ICON_SLOT, useButtonStyles} from '../Button/Button.styles';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {useIconButtonStyles} from '../IconButton/IconButton.styles';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useAstryx} from '../theme/useAstryx';
import {
  MOBILE_NAV_TOGGLE_CONTRACT,
  type MobileNavToggleCoreProps,
} from './MobileNavToggle.contract';
import {recordTogglePress} from './internal/toggleOrigin';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type MobileNavToggleProps = MobileNavToggleCoreProps & RNBaseProps;

const DEFAULT_LABEL = String(
  MOBILE_NAV_TOGGLE_CONTRACT.core.label?.default ?? '',
);

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;

export function MobileNavToggle({
  children,
  label = DEFAULT_LABEL,
  ...base
}: MobileNavToggleProps): React.JSX.Element | null {
  useInspectable('MobileNavToggle', base);
  const shell = useAppShell();
  if (!shell || !shell.isMobile || !shell.hasMobileNav) {
    return null;
  }
  return (
    <ToggleButton shell={shell} label={label} base={base}>
      {children}
    </ToggleButton>
  );
}
MobileNavToggle.astryxPart = 'MobileNavToggle';

function ToggleButton({
  shell,
  label,
  base,
  children,
}: {
  shell: AppShellContextValue;
  label: string;
  base: RNBaseProps;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useButtonStyles();
  const square = useIconButtonStyles();
  const a = useAstryx();
  const strings = useStrings();
  const window = useWindowDimensions();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'MobileNavToggle',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  const ink = s.words.ghost.color;
  const baseProps = baseTargetProps(base);
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={(event: GestureResponderEvent) => {
        recordTogglePress(event.nativeEvent?.pageX ?? Number.NaN, window.width);
        shell.setMobileNavOpen(!shell.isMobileNavOpen);
      }}
      // An assistive activation (iOS: VoiceOver double-tap, Full Keyboard Access Space) has no touch position: the
      // toggle's own centre stands for it, so the drawer opens from the toggle's side as a tap there would.
      onAccessibilityTap={() => {
        const toggle = () => shell.setMobileNavOpen(!shell.isMobileNavOpen);
        const node = ref.current as {
          measureInWindow?: (
            callback: (x: number, y: number, width: number) => void,
          ) => void;
        } | null;
        if (typeof node?.measureInWindow !== 'function') {
          recordTogglePress(Number.NaN, window.width);
          toggle();
          return;
        }
        node.measureInWindow((x, _y, width) => {
          recordTogglePress(x + width / 2, window.width);
          toggle();
        });
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessibilityRole="button"
      accessibilityLabel={composeLabel(strings, [label])}
      accessibilityState={{expanded: shell.isMobileNavOpen}}
      style={[
        s.root,
        square.size.md,
        s.fill.ghost,
        isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {state => (
        <SlotSizeContext.Provider value={BUTTON_ICON_SLOT.md}>
          <SurroundingText color={ink} textStyle={s.label}>
            {isPresent(children) ? (
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                {children}
              </View>
            ) : (
              <Icon icon="menu" color="inherit" />
            )}
            {feedback.overlay(state)}
          </SurroundingText>
        </SlotSizeContext.Provider>
      )}
    </Pressable>
  );
}
