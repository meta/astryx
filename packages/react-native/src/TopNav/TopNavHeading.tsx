// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavHeading — the product / suite / account heading in TopNav's heading slot (core TopNavHeading).
 * @input logo, heading(+Href), superheading(+Href), subheading(+Href), headerEndContent, menu; id/isHidden
 * @output [logo] [superheading / heading / subheading] [chevron] [end], core's interaction boundary: no menu + only
 *   headingHref → one link; no menu + other hrefs → each such line its own link; menu + no hrefs → the whole heading is
 *   the trigger (button, expanded, chevron); menu + hrefs → independent links and a chevron trigger ("<heading>, Menu")
 * @position TopNav `heading`
 * RN/system control: RN `Pressable` + `Text`; no system title view holds links and a menu. The menu (NavHeadingMenu)
 *   opens in B12's surface (anchored in a LayerProvider, a sheet on a compact window); its rows
 *   close it through NavHeadingCloseContext. Links open via LinkProvider; a rejected href stays visible, inert.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {isAcceptedHref} from '../internal/href';
import {useOpenURL} from '../internal/link';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {NavHeadingCloseContext} from '../internal/navHeadingClose';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {MenuHost} from './internal/MenuHost';
import type {TopNavHeadingCoreProps} from './TopNavHeading.contract';
import {useTopNavHeadingStyles} from './TopNavHeading.styles';
import {useComponentOverrides} from '../theme/componentOverrides';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type TopNavHeadingProps = TopNavHeadingCoreProps & RNBaseProps;

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;
const hasWords = (value: string | undefined): value is string =>
  value !== undefined && value !== '';

interface PressProps {
  part: string;
  label: string;
  role: 'link' | 'button' | 'text';
  isExpanded?: boolean | undefined;
  onActivate: () => void;
  pressRef?: React.RefObject<HostInstance | null>;
  look: 'block' | 'link' | 'chevron';
  testID?: string | undefined;
  children: React.ReactNode;
}

/**
 * A heading line that is no control: one screen-reader element, and not keyboard-focusable (a Pressable is focusable
 * unless it says `focusable={false}`).
 */
function readOnlyPressProps() {
  const element = screenReaderElementProps();
  return element.accessible ? element : {...element, focusable: false};
}

/** One press target of the heading: the whole block, a word line or the chevron. */
function HeadingPress({
  part,
  label,
  role,
  isExpanded,
  onActivate,
  pressRef,
  look,
  testID,
  children,
}: PressProps): React.JSX.Element {
  const s = useTopNavHeadingStyles();
  const a = useAstryx();
  const strings = useStrings();
  const ownRef = React.useRef<HostInstance>(null);
  const ref = pressRef ?? ownRef;
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'TopNavHeading',
    part,
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(
    look === 'link' ? a.tokens.radius.inner : a.tokens.radius.element,
  );
  const [isFocused, setFocused] = React.useState(false);
  const isActionable = role !== 'text';
  return (
    <Pressable
      ref={ref}
      {...(testID !== undefined ? {testID} : null)}
      hitSlop={hitSlop}
      onPress={isActionable ? onActivate : undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isActionable ? {android_ripple: feedback.androidRipple} : null)}
      {...(isActionable ? {accessible: true} : readOnlyPressProps())}
      accessibilityRole={role}
      accessibilityLabel={composeLabel(strings, [label])}
      {...(isExpanded !== undefined
        ? {accessibilityState: {expanded: isExpanded}}
        : null)}
      style={[s[look], isFocused && s.focusRing]}>
      {state => (
        <>
          {children}
          {isActionable ? feedback.overlay(state) : null}
        </>
      )}
    </Pressable>
  );
}

export function TopNavHeading({
  logo,
  heading,
  headingHref,
  superheading,
  superheadingHref,
  subheading,
  subheadingHref,
  headerEndContent,
  menu,
  ...base
}: TopNavHeadingProps): React.JSX.Element {
  useInspectable('TopNavHeading', base);
  const s = useTopNavHeadingStyles();
  const strings = useStrings();
  const openURL = useOpenURL();
  // Theme component overrides (DECISIONS I13): the heading's words and the menu chevron.
  const o = useComponentOverrides('TopNavHeading');
  const baseProps = baseTargetProps(base);
  const hasMenu = isPresent(menu);
  const hasAnyHref =
    headingHref !== undefined ||
    superheadingHref !== undefined ||
    subheadingHref !== undefined;
  const allWords = composeLabel(strings, [superheading, heading, subheading]);
  const name = heading ?? superheading ?? subheading;
  const open = (href: string | undefined) => {
    if (href !== undefined && isAcceptedHref(href)) {
      openURL(href);
    }
  };
  const linkRole = (href: string | undefined) =>
    href !== undefined && isAcceptedHref(href) ? 'link' : 'text';

  // A word line: plain words, or its own link when it has an href and the heading is not one press target.
  const line = (
    words: string | undefined,
    href: string | undefined,
    style: 'superheading' | 'heading' | 'subheading',
    independent: boolean,
  ) => {
    if (!hasWords(words)) {
      return null;
    }
    const text = (
      <RNText
        style={[s[style], style === 'heading' && o.text]}
        {...textRamp(style === 'heading' ? 'large' : 'supporting')}>
        {words}
      </RNText>
    );
    if (!independent || href === undefined) {
      return text;
    }
    return (
      <HeadingPress
        part={style}
        label={words}
        role={linkRole(href)}
        onActivate={() => open(href)}
        look="link"
        testID={base.id !== undefined ? `${base.id}-${style}` : undefined}>
        {text}
      </HeadingPress>
    );
  };
  const wordsBlock = (independent: boolean) => (
    <View style={s.words}>
      {line(superheading, superheadingHref, 'superheading', independent)}
      {line(heading, headingHref, 'heading', independent)}
      {line(subheading, subheadingHref, 'subheading', independent)}
    </View>
  );
  const logoSlot = isPresent(logo) ? <View style={s.logo}>{logo}</View> : null;
  const chevron = (
    <SurroundingText color={o.text?.color ?? s.chevronInk.color}>
      <Icon icon="chevronDown" size="sm" color="inherit" />
    </SurroundingText>
  );
  const end = isPresent(headerEndContent) ? (
    <View style={s.end}>{headerEndContent}</View>
  ) : null;
  const menuTitle = name ?? strings.menu;
  const rows = (close: () => void) => (
    <NavHeadingCloseContext.Provider value={{closeMenu: close}}>
      {menu}
    </NavHeadingCloseContext.Provider>
  );

  let body: React.ReactNode;
  if (!hasMenu) {
    const onlyHeadingHref =
      headingHref !== undefined &&
      superheadingHref === undefined &&
      subheadingHref === undefined;
    body = onlyHeadingHref ? (
      <HeadingPress
        part="link"
        label={allWords}
        role={linkRole(headingHref)}
        onActivate={() => open(headingHref)}
        look="block"
        testID={base.id !== undefined ? `${base.id}-link` : undefined}>
        {logoSlot}
        {wordsBlock(false)}
      </HeadingPress>
    ) : (
      <View style={s.block}>
        {logoSlot}
        {wordsBlock(true)}
      </View>
    );
  } else if (!hasAnyHref) {
    body = (
      <MenuHost
        title={menuTitle}
        isHidden={base.isHidden === true}
        testID={base.id}
        renderTrigger={({isExpanded, toggle, triggerRef}) => (
          <HeadingPress
            part="trigger"
            label={allWords}
            role="button"
            isExpanded={isExpanded}
            onActivate={toggle}
            pressRef={triggerRef}
            look="block"
            testID={base.id !== undefined ? `${base.id}-trigger` : undefined}>
            {logoSlot}
            {wordsBlock(false)}
            {chevron}
          </HeadingPress>
        )}>
        {state => rows(state.close)}
      </MenuHost>
    );
  } else {
    body = (
      <>
        <View style={s.block}>
          {logoSlot}
          {wordsBlock(true)}
        </View>
        <MenuHost
          title={menuTitle}
          isHidden={base.isHidden === true}
          testID={base.id}
          renderTrigger={({isExpanded, toggle, triggerRef}) => (
            <HeadingPress
              part="trigger"
              label={composeLabel(strings, [name, strings.menu])}
              role="button"
              isExpanded={isExpanded}
              onActivate={toggle}
              pressRef={triggerRef}
              look="chevron"
              testID={base.id !== undefined ? `${base.id}-trigger` : undefined}>
              {chevron}
            </HeadingPress>
          )}>
          {state => rows(state.close)}
        </MenuHost>
      </>
    );
  }

  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      {body}
      {end}
    </View>
  );
}
TopNavHeading.astryxPart = 'TopNavHeading';
