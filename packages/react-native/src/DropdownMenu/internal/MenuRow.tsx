// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/MenuRow.tsx
 * @input A row's words, icon, end content, variant, disabled flag, checked state, trailing mark and press handler
 * @output One menu row: a Pressable read as one element (role menuitem, named by label + description, with the
 *   disabled / checked / expanded state), padded to the hit floor, audited, with the platform press feedback
 * @position Drawn by DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioItem and DropdownMenuSubMenu (and
 *   the ContextMenu aliases, which are the same functions). Not exported.
 * RN/system control: React Native `Pressable`. No system menu row fits: UIMenu/PopupMenu are not bridged by RN core and
 *   cannot carry the theme, end content or the sheet presentation. B06's Item was considered: its Pressable reads as a
 *   button or link, and a menu row must read as a menu item with checked/expanded state, so the row draws its own
 *   Pressable with Item's slot order (indicator, icon, label/description, end content, trailing mark).
 * Checkable rows keep the role `menuitem` and add `checked` (A §4.1: RN has no menuitemcheckbox/menuitemradio role).
 * Platform look (internal/drawnLook, src/platform/drawnMenu.ts): in an anchored menu on iOS the row is UIMenu's as of
 *   iOS 26 — a leading checkmark column (reserved for every row of a view that has checkable rows), a leading icon,
 *   17 pt title over a 15 pt subtitle, end content trailing; on Android it is Material 3's — leading checkmark and icon,
 *   label-large words, 48 dp tall; checkbox and radio rows both draw a checkmark there, as the system menus do. The
 *   highlight (press, hover, keyboard focus, an open sub-menu row) is UIMenu's platter on iOS — inset from the panel's
 *   sides with the concentric corner (drawnMenu.styles `platter`) — and the full row on Android. The bottom sheet's
 *   touch rows, NavHeadingMenu rows and the web keep core's row (indicator, icon, words, end content).
 */
import {destructiveText} from '../../theme/contrast';
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../../platform/Pressable';
import type {HostInstance, LayoutChangeEvent, ViewStyle} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {CheckboxIndicator} from '../../Indicator/CheckboxIndicator';
import {RadioIndicator} from '../../Indicator/RadioIndicator';
import {composeLabel, useTargetAudit} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {useStrings} from '../../i18n/strings';
import {useHitSlop} from '../../platform/hitTarget';
import {
  concentricRadius,
  usePressFeedback,
} from '../../platform/usePressFeedback';
import {UIMENU_METRICS} from '../../platform/drawnMenu';
import {Spinner} from '../../Spinner/Spinner';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {
  MENU_ROW_ICON_SLOT,
  useDropdownMenuItemStyles,
} from '../DropdownMenuItem.styles';
import {
  MenuRowLayoutContext,
  MenuGroupLayoutContext,
  MenuLevelContext,
  useMenuContext,
} from './context';
import {useDrawnMenu, useDrawnMenuFor} from './drawnLook';
import {withInspectRef} from '../../platform/inspect/registry';
import {menuRowNativeRole} from '../../platform/a11yRoles';

export interface MenuRowProps {
  /** The catalog name the row belongs to, for the target audit. */
  part: string;
  label: string;
  description?: string | undefined;
  icon?: IconName | undefined;
  /** An emoji or short text drawn in the icon's place when there is no icon (DropdownMenuItem `glyph`). */
  glyph?: string | undefined;
  endContent?: React.ReactNode;
  variant?: 'default' | 'destructive';
  isDisabled: boolean;
  check?: {kind: 'checkbox' | 'radio'; checked: boolean} | undefined;
  trailing?: 'chevron' | 'spinner' | null;
  /** The row's look: a menu row (default) or a NavHeadingMenu row (core NavHeadingMenuItem's padding and radius). */
  look?: 'menu' | 'nav';
  /** A sub-menu trigger row: whether its rows are shown. */
  isExpanded?: boolean | undefined;
  onActivate: () => void;
  base: RNBaseProps;
  /** The row's own view, for a flyout anchor (one ref also serves the hit floor and the audit). */
  rowRef?: React.RefObject<HostInstance | null>;
  onLayout?: (event: LayoutChangeEvent) => void;
}

/** Stable ids for the rows' frame reports (MenuRowLayoutContext). */
let nextMenuRowId = 1;

export function MenuRow({
  part,
  label,
  description,
  icon,
  glyph,
  endContent,
  variant = 'default',
  isDisabled,
  check,
  trailing = null,
  look = 'menu',
  isExpanded,
  onActivate,
  base,
  rowRef,
  onLayout: ownLayout,
}: MenuRowProps): React.JSX.Element {
  const reportFrame = React.useContext(MenuRowLayoutContext);
  const rowId = React.useRef<number | null>(null);
  if (rowId.current === null) {
    rowId.current = nextMenuRowId++;
  }
  const frame = React.useRef<{y: number; height: number} | null>(null);
  // Report again to a new reporter (a group that just learned its offset), and drop out on unmount.
  React.useEffect(() => {
    if (reportFrame === null) {
      return undefined;
    }
    if (frame.current !== null) {
      reportFrame(rowId.current!, frame.current);
    }
    return () => reportFrame(rowId.current!, null);
  }, [reportFrame]);
  const onLayout =
    reportFrame === null
      ? ownLayout
      : (event: LayoutChangeEvent) => {
          frame.current = {
            y: event.nativeEvent.layout.y,
            height: event.nativeEvent.layout.height,
          };
          reportFrame(rowId.current!, frame.current);
          ownLayout?.(event);
        };
  const s = useDropdownMenuItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const menu = useMenuContext();
  const level = React.useContext(MenuLevelContext);
  const layout = React.useContext(MenuGroupLayoutContext);
  const density = menu?.density ?? 'md';
  const drawn = useDrawnMenu();
  const ownRef = React.useRef<HostInstance>(null);
  const ref = rowRef ?? ownRef;
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component: part, ...(hitSlop ? {hitSlop} : null)});
  // The panel the row sits in: a nav list (NavHeadingMenu) keeps core's rows but still sits in the platform panel.
  const panel = useDrawnMenuFor(
    menu && density !== 'touch' ? menu.surface : null,
  );
  // In UIMenu's panel (iOS) the highlight is an inset platter with a concentric corner, so it never squares off the
  // panel's 30 pt corners: the drawn row's is UIMenu's own (10 pt in, 20 pt corners); a core row (a nav list), whose
  // words start `space.s1` + its padding from the panel's side, takes it `space.s1` in, still clear of the corner
  // (the first row is the panel's 10 pt padding down). Android's highlight is the full row (Material 3).
  const platter =
    panel?.look !== 'ios' || layout === 'row'
      ? null
      : drawn && look === 'menu'
        ? {
            radius: concentricRadius(
              UIMENU_METRICS.containerRadius,
              UIMENU_METRICS.highlightInset,
            ),
            inset: {horizontal: UIMENU_METRICS.highlightInset},
          }
        : {
            radius: concentricRadius(
              UIMENU_METRICS.containerRadius,
              UIMENU_METRICS.containerPaddingBlock,
            ),
            inset: {horizontal: a.tokens.space.s1},
          };
  const platterInset = platter?.inset.horizontal;
  const platterRadius = platter?.radius;
  const platterFrame = React.useMemo<ViewStyle | null>(
    () =>
      platterInset === undefined
        ? null
        : {
            position: 'absolute',
            top: 0,
            bottom: 0,
            start: platterInset,
            end: platterInset,
            borderRadius: platterRadius,
          },
    [platterInset, platterRadius],
  );
  const feedback = usePressFeedback(
    platter
      ? platter.radius
      : drawn && look === 'menu'
        ? a.tokens.radius.none
        : a.tokens.radius.element,
    platter ? {inset: platter.inset} : undefined,
  );
  const [isFocused, setFocused] = React.useState(false);

  // Core: the first enabled row of the menu takes focus when it opens; disabled rows take no focus.
  const claimFirst = menu?.claimFirst;
  React.useLayoutEffect(() => {
    if (!isDisabled && level.level === 0 && level.isActive) {
      claimFirst?.(ref.current);
    }
  }, [claimFirst, isDisabled, level.level, level.isActive, ref]);

  const words = isDisabled
    ? s.disabledWords
    : variant === 'destructive'
      ? s.destructiveWords
      : null;
  const ink = (words ?? s.label).color ?? a.tokens.color.textPrimary;
  const hasDescription = description !== undefined && description !== '';
  const baseProps = baseTargetProps(base);
  const state: {
    disabled: boolean;
    checked?: boolean;
    expanded?: boolean;
    busy?: boolean;
  } = {disabled: isDisabled};
  if (trailing === 'spinner') {
    state.busy = true;
  }
  if (check) {
    state.checked = check.checked;
  }
  if (isExpanded !== undefined) {
    state.expanded = isExpanded;
  }
  const indicatorSize = density === 'touch' ? 'md' : 'sm';
  const accessibility = {
    accessible: true,
    accessibilityRole: 'menuitem' as const,
    // On iOS the row is also a button natively (platform/a11yRoles `menuRowNativeRole`, QA-10).
    ...(menuRowNativeRole() ? {role: menuRowNativeRole()} : null),
    accessibilityLabel: composeLabel(strings, [
      label,
      hasDescription && description,
    ]),
    accessibilityState: state,
  };

  const glyphText =
    icon === undefined && glyph !== undefined && glyph !== ''
      ? glyph
      : undefined;
  const glyphSlot = (cell: boolean) => (
    <RNText
      style={[s.glyph, cell && s.cellGlyph]}
      accessible={false}
      importantForAccessibility="no">
      {glyphText}
    </RNText>
  );

  // A DropdownMenuGroup `layout="row"` cell (library addition): only the icon or glyph, the label as the element's name.
  if (layout === 'row') {
    return (
      <Pressable
        {...baseProps}
        ref={withInspectRef(baseProps, ref)}
        hitSlop={hitSlop}
        onPress={() => {
          if (!isDisabled) {
            onActivate();
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...(onLayout ? {onLayout} : null)}
        {...(isDisabled
          ? {disabled: true}
          : {android_ripple: feedback.androidRipple})}
        {...accessibility}
        // A checked cell (a checkable reaction) shows selected, as a reaction palette marks the chosen one.
        style={[
          s.cell,
          check?.checked === true && s.cellSelected,
          isFocused && s.focusRing,
          baseProps.style,
        ]}>
        {pressState => (
          <SurroundingText
            color={
              drawn
                ? isDisabled
                  ? a.tokens.color.textDisabled
                  : variant === 'destructive'
                    ? destructiveText(a)
                    : a.tokens.color.textPrimary
                : ink
            }
            textStyle={s.label}>
            {icon !== undefined ? (
              <Icon icon={icon} color="inherit" size="lg" />
            ) : glyphText !== undefined ? (
              glyphSlot(true)
            ) : null}
            {isDisabled ? null : feedback.overlay(pressState)}
          </SurroundingText>
        )}
      </Pressable>
    );
  }

  if (drawn && look === 'menu') {
    const d = drawn.s;
    const dWords = isDisabled
      ? d.disabledWords
      : variant === 'destructive'
        ? d.destructiveWords
        : null;
    // The same content tokens as core's row (the drawn look changes only the container and metrics).
    const dInk = isDisabled
      ? a.tokens.color.textDisabled
      : variant === 'destructive'
        ? destructiveText(a)
        : a.tokens.color.textPrimary;
    const mark =
      check || level.reservesCheck === true ? (
        <View style={d.mark}>
          {check?.checked === true ? (
            <Icon icon="check" color="inherit" size="sm" />
          ) : null}
        </View>
      ) : null;
    const iconSlot =
      icon !== undefined ? (
        <View style={d.icon}>
          <Icon icon={icon} color="inherit" />
        </View>
      ) : glyphText !== undefined ? (
        <View style={d.icon}>{glyphSlot(false)}</View>
      ) : null;
    const end =
      endContent !== undefined &&
      endContent !== null &&
      endContent !== false ? (
        <View style={d.slot}>{endContent}</View>
      ) : null;
    const isIOS = drawn.look === 'ios';
    return (
      <Pressable
        {...baseProps}
        ref={withInspectRef(baseProps, ref)}
        hitSlop={hitSlop}
        onPress={() => {
          if (!isDisabled) {
            onActivate();
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...(onLayout ? {onLayout} : null)}
        {...(isDisabled
          ? {disabled: true}
          : {android_ripple: feedback.androidRipple})}
        {...accessibility}
        style={[d.row, mark !== null && d.rowWithMark, baseProps.style]}>
        {pressState => (
          <SlotSizeContext.Provider value={MENU_ROW_ICON_SLOT[density]}>
            <SurroundingText color={dInk} textStyle={d.label}>
              {isExpanded === true || isFocused ? (
                <View
                  pointerEvents="none"
                  style={[
                    d.platter,
                    isExpanded === true && d.open,
                    isFocused && d.focusRing,
                  ]}
                />
              ) : null}
              {mark}
              {iconSlot}
              <View style={d.text}>
                <RNText style={[d.label, dWords]} dynamicTypeRamp="body">
                  {label}
                </RNText>
                {hasDescription ? (
                  <RNText
                    style={[d.subtitle, dWords]}
                    dynamicTypeRamp={isIOS ? 'subheadline' : 'footnote'}>
                    {description}
                  </RNText>
                ) : null}
              </View>
              {end}
              {trailing === 'chevron' ? (
                <View style={d.slot}>
                  <Icon icon="chevronRight" color="inherit" size="sm" />
                </View>
              ) : null}
              {trailing === 'spinner' ? (
                <View
                  style={d.slot}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants">
                  <Spinner size="sm" shade="inherit" />
                </View>
              ) : null}
              {isDisabled ? null : feedback.overlay(pressState)}
            </SurroundingText>
          </SlotSizeContext.Provider>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isDisabled) {
          onActivate();
        }
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(onLayout ? {onLayout} : null)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      {...accessibility}
      style={[
        s.root,
        s.density[density],
        check && density !== 'touch' && s.checkRow,
        look === 'nav' && density !== 'touch' && s.nav[density],
        !platter && isExpanded === true && s.open,
        !platter && isFocused && s.focusRing,
        baseProps.style,
      ]}>
      {pressState => (
        <SlotSizeContext.Provider value={MENU_ROW_ICON_SLOT[density]}>
          <SurroundingText color={ink} textStyle={s.label}>
            {platter && (isExpanded === true || isFocused) ? (
              <View
                pointerEvents="none"
                style={[
                  platterFrame,
                  isExpanded === true && s.open,
                  isFocused && s.focusRing,
                ]}
              />
            ) : null}
            {check ? (
              <View style={s.slot}>
                {check.kind === 'checkbox' ? (
                  <CheckboxIndicator
                    state={check.checked ? 'checked' : 'unchecked'}
                    size={indicatorSize}
                    isDisabled={isDisabled}
                  />
                ) : (
                  <RadioIndicator
                    state={check.checked ? 'checked' : 'unchecked'}
                    size={indicatorSize}
                    isDisabled={isDisabled}
                  />
                )}
              </View>
            ) : null}
            {icon !== undefined ? (
              <View style={s.slot}>
                <Icon icon={icon} color="inherit" />
              </View>
            ) : glyphText !== undefined ? (
              <View style={s.slot}>{glyphSlot(false)}</View>
            ) : null}
            <View style={s.text}>
              <RNText style={[s.label, words]} {...textRamp('body')}>
                {label}
              </RNText>
              {hasDescription ? (
                <RNText
                  style={[s.description, words]}
                  {...textRamp('supporting')}>
                  {description}
                </RNText>
              ) : null}
            </View>
            {endContent !== undefined &&
            endContent !== null &&
            endContent !== false ? (
              <View style={s.slot}>{endContent}</View>
            ) : null}
            {trailing === 'chevron' ? (
              <View style={s.slot}>
                <Icon icon="chevronRight" color="inherit" size="sm" />
              </View>
            ) : null}
            {trailing === 'spinner' ? (
              <View
                style={s.slot}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                <Spinner size="sm" shade="inherit" />
              </View>
            ) : null}
            {isDisabled ? null : feedback.overlay(pressState)}
          </SurroundingText>
        </SlotSizeContext.Provider>
      )}
    </Pressable>
  );
}
