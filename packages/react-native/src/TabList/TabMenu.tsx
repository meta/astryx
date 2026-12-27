// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TabMenu — a tab that opens a menu of further tab options (core TabMenu).
 * @input label, options; id/isHidden
 * @output A tab-styled trigger (role button, expanded and selected state; its place "3 of 3" in the value) showing
 *   the selected option's label, else
 *   `label`, with a chevron; while open, DropdownMenu's menu of radio rows named by `label` (an anchored menu, or a
 *   bottom sheet on a compact touch screen)
 * @position Last in a TabList, holding the less used destinations
 * RN/system control: none fits for the menu (see DropdownMenu): B12's menu internals (open state, anchored surface or
 *   BottomSheet, light dismiss, Android back, focus return). MoreMenu was considered: its trigger is icon-only, and
 *   core's TabMenu trigger shows words like a tab. Trigger: RN `Pressable` drawn from Tab's tables.
 * Behaviour: choosing an option reports its value to TabList onChange and closes the menu; while the TabList value
 *   matches an option, the trigger reads as selected and the strip's underline sits under it.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {MenuSurface} from '../DropdownMenu/internal/MenuSurface';
import {
  useMenuOpenState,
  useOpenedAfterMount,
  useSurfaceKind,
} from '../DropdownMenu/internal/state';
import {DropdownMenuRadioGroup} from '../DropdownMenu/DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from '../DropdownMenu/DropdownMenuRadioItem';
import {Icon} from '../Icon/Icon';
import {
  composeLabel,
  useAccessibilityFocusReturn,
  useTargetAudit,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {tabPositionValue} from '../internal/platformRoles';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useLayerContext} from '../Layer/internal/context';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useAnchor, useOutsideDismiss} from '../Popover/internal/anchored';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {useTabListContext} from './internal/context';
import {TAB_ICON_SLOT, useTabStyles} from './Tab.styles';
import type {TabMenuCoreProps} from './TabMenu.contract';
import {TAB_MENU_CHEVRON, useTabMenuStyles} from './TabMenu.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type TabMenuProps = TabMenuCoreProps & RNBaseProps;

export function TabMenu({
  label,
  options,
  ...base
}: TabMenuProps): React.JSX.Element {
  useInspectable('TabMenu', base);
  const t = useTabStyles();
  const s = useTabMenuStyles();
  const a = useAstryx();
  const strings = useStrings();
  const list = useTabListContext();
  const position = usePosition();
  const layer = useLayerContext();
  const key = `astryx-tab-menu-${React.useId()}`;
  const state = useMenuOpenState(undefined, undefined);
  const open = state.wanted && base.isHidden !== true;
  const kind = useSurfaceKind(open, 'adaptive');
  const anchor = useAnchor(open && kind === 'popover', layer);
  const {markInside} = useOutsideDismiss(
    open && kind === 'popover',
    state.close,
  );
  const escapeRef = React.useRef<() => void>(state.close);
  useBackDismiss(open && kind === 'popover', () => escapeRef.current());
  const focusOnOpen = useOpenedAfterMount(open);
  const triggerRef = React.useRef<HostInstance>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  const hitSlop = useHitSlop(triggerRef);
  useTargetAudit(triggerRef, {
    component: 'TabMenu',
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);

  const size = list?.size ?? 'md';
  const chosen =
    list === null
      ? undefined
      : options.find(option => option.value === list.value);
  const isSelected = chosen !== undefined;
  const shown = chosen?.label ?? label;
  const ink = (isSelected ? t.ink.selected : t.ink.rest).color;

  // The strip's underline follows the selected option: report this trigger's box under its value.
  const report = list?.reportLayout;
  const chosenValue = chosen?.value;
  const box = React.useRef<{x: number; width: number} | null>(null);
  React.useEffect(() => {
    if (chosenValue === undefined || report === undefined) {
      return undefined;
    }
    if (box.current !== null) {
      report(chosenValue, {...box.current, isStacked: false});
    }
    return () => report(chosenValue, null);
  }, [report, chosenValue]);
  const onLayout = (event: LayoutChangeEvent) => {
    anchor.onLayout(event);
    const {x, width} = event.nativeEvent.layout;
    box.current = {x, width};
    if (chosenValue !== undefined) {
      report?.(chosenValue, {x, width, isStacked: false});
    }
  };

  const baseProps = baseTargetProps(base);
  return (
    <View
      ref={anchor.ref}
      style={[s.wrapper, list?.layout === 'fill' && s.fill]}
      onLayout={onLayout}
      onTouchStart={markInside}
      {...(base.id !== undefined ? {testID: `${base.id}-anchor`} : null)}>
      <Pressable
        {...baseProps}
        ref={withInspectRef(baseProps, triggerRef)}
        hitSlop={hitSlop}
        onPress={state.toggle}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        android_ripple={feedback.androidRipple}
        accessibilityRole="button"
        accessibilityLabel={composeLabel(strings, [shown, isSelected && label])}
        accessibilityState={{expanded: open, selected: isSelected}}
        accessibilityValue={tabPositionValue(
          strings,
          list === null ? null : position,
        )}
        style={[
          t.root,
          t.height[size],
          list?.layout === 'fill' && t.fill,
          feedback.clip,
          isFocused && t.focusRing,
          baseProps.style,
        ]}>
        {pressState => (
          <SurroundingText color={ink} textStyle={t.label[size]}>
            <RNText
              style={[
                t.label[size],
                isSelected && t.labelSelected,
                {color: ink},
                t.labelShrink,
              ]}
              numberOfLines={1}
              ellipsizeMode="tail"
              {...textRamp('label')}>
              {shown}
            </RNText>
            <SlotSizeContext.Provider value={TAB_ICON_SLOT[size]}>
              <View style={s.chevron}>
                <Icon icon={TAB_MENU_CHEVRON} />
              </View>
            </SlotSizeContext.Provider>
            {feedback.overlay(pressState)}
          </SurroundingText>
        )}
      </Pressable>
      <MenuSurface
        open={open}
        kind={kind}
        layer={layer}
        layerKey={key}
        windowAnchor={anchor.windowAnchor}
        localAnchor={anchor.localAnchor}
        placement="below"
        alignment="start"
        minWidth={anchor.localAnchor.width}
        title={label}
        density={size}
        close={state.close}
        markInside={markInside}
        escapeRef={escapeRef}
        focusOnOpen={focusOnOpen}
        testID={base.id !== undefined ? `${base.id}-menu` : undefined}>
        <DropdownMenuRadioGroup
          label={label}
          value={chosen?.value ?? ''}
          onChange={next => list?.select(next)}>
          {options.map(option => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              label={option.label}
            />
          ))}
        </DropdownMenuRadioGroup>
      </MenuSurface>
    </View>
  );
}
TabMenu.astryxPart = 'TabMenu';
