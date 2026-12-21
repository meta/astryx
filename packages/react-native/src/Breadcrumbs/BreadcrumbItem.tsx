// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BreadcrumbItem — one step of a Breadcrumbs trail (core BreadcrumbItem).
 * @input children (the words), href, onClick, isCurrent, startIcon; id/isHidden
 * @output The separator before it (not on the first step), then a Pressable with role link (href) or button
 *   (onClick only), or text for the current page (named with the "current page" word) and for a step that leads
 *   nowhere
 * @position Inside Breadcrumbs
 * RN/system control: React Native `Pressable` around RN `Text` (as B06 Link: hit floor via useHitSlop, the audit, the
 *   pressed underline). The href opens through LinkProvider after onClick; a rejected destination is inert.
 *   Menus on a step are off in v1 (DECISIONS A3).
 * Composition: reads its index (PositionContext) and BreadcrumbsContext: registers its words, link and icon (the
 *   overflow menu's row when it is folded), reports its natural width, renders nothing while folded, and the first
 *   step draws the overflow menu after itself.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {BREADCRUMB_ICON_SLOT} from './Breadcrumbs.styles';
import {useBreadcrumbsContext} from './internal/context';
import type {BreadcrumbItemCoreProps} from './BreadcrumbItem.contract';
import {useBreadcrumbItemStyles} from './BreadcrumbItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type BreadcrumbItemProps = BreadcrumbItemCoreProps & RNBaseProps;

export function BreadcrumbItem({
  children,
  href,
  onClick: onClickProp,
  onPress,
  isCurrent,
  startIcon,
  ...base
}: BreadcrumbItemProps): React.JSX.Element | null {
  useInspectable('BreadcrumbItem', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useBreadcrumbItemStyles();
  const a = useAstryx();
  const strings = useStrings();
  const trail = useBreadcrumbsContext();
  const position = usePosition();
  const openURL = useOpenURL();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'BreadcrumbItem',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.inner);
  const [isFocused, setFocused] = React.useState(false);

  const index = position?.index ?? 0;
  const count = position?.count ?? 1;
  const isLast = index === count - 1;
  const current =
    isCurrent ?? (trail !== null && !trail.hasExplicitCurrent && isLast);
  const accepted = href !== undefined && isAcceptedHref(href);
  const isActionable = !current && (accepted || onClick !== undefined);
  const variant = trail?.variant ?? 'default';

  const register = trail?.register;
  React.useLayoutEffect(() => {
    register?.(
      index,
      {
        label: children,
        href: accepted ? href : undefined,
        startIcon,
        isCurrent,
        isActionable: accepted || onClick !== undefined,
      },
      onClick,
    );
  });
  React.useEffect(
    () => () => register?.(index, null, undefined),
    [register, index],
  );

  const isFolded = trail?.collapsed.has(index) === true;
  const shrinks = trail?.isSaturated === true && isLast;
  const onLayout = (event: LayoutChangeEvent) => {
    if (!shrinks) {
      trail?.reportWidth(index, event.nativeEvent.layout.width);
    }
  };
  if (isFolded) {
    return null;
  }

  const ink = current
    ? variant === 'supporting'
      ? s.ink.currentSupporting
      : s.ink.current
    : s.ink.link;
  const words = (underline: boolean) => (
    <SurroundingText color={ink.color} textStyle={s.words[variant]}>
      {startIcon !== undefined ? (
        <SlotSizeContext.Provider value={BREADCRUMB_ICON_SLOT}>
          <Icon icon={startIcon} />
        </SlotSizeContext.Provider>
      ) : null}
      <RNText
        style={[s.words[variant], ink, underline && s.underline]}
        numberOfLines={1}
        ellipsizeMode="tail"
        {...textRamp(variant === 'supporting' ? 'supporting' : 'body')}>
        {children}
      </RNText>
    </SurroundingText>
  );
  const baseProps = baseTargetProps(base);
  const crumb = isActionable ? (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        onClick?.();
        if (accepted) {
          openURL(href);
        }
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessibilityRole={accepted ? 'link' : 'button'}
      accessibilityLabel={composeLabel(strings, [children])}
      style={[s.crumb, isFocused && s.focusRing, baseProps.style]}>
      {state => (
        <>
          {words(state.pressed)}
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  ) : (
    <View
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      {...screenReaderElementProps()}
      accessibilityRole="text"
      accessibilityLabel={composeLabel(strings, [
        children,
        current && strings.currentPage,
      ])}
      style={[s.crumb, baseProps.style]}>
      {words(false)}
    </View>
  );
  return (
    <>
      <View
        style={[s.step, shrinks && s.shrink]}
        onLayout={onLayout}
        {...(base.id !== undefined ? {testID: `${base.id}-step`} : null)}>
        {index > 0 && trail !== null ? trail.separator : null}
        {crumb}
      </View>
      {index === 0 ? (trail?.overflow ?? null) : null}
    </>
  );
}
BreadcrumbItem.astryxPart = 'BreadcrumbItem';
