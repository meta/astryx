// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Citation — an inline reference to an external source (core Citation).
 * @input source ({title, url?, src?}), number, variant; id/isHidden
 * @output `label`: a chip with an optional favicon and the source title (one line, cut with an ellipsis);
 *   `number`: a compact numbered badge. A link to the url when it is accepted; inert otherwise.
 * @position after a sentence or claim, in AI responses and articles; one variant per context
 *   — as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the leading edge only where
 *   its parent stretches it (a default stack, or a plain View, whose alignment it cannot read: centre it there with an
 *   HStack/VStack or a style alignSelf).
 * RN/system control: `Pressable` (link role) for an accepted url, opened through the app opener (useOpenURL); RN
 *   `Image` for the favicon. React Native text cannot hold a view inline, so the badge sits beside text, not raised
 *   inside a line of it.
 * Composition: none (leaf). The url rule is internal/url.ts.
 */
import React from 'react';
import {Image, Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {useOpenURL} from '../internal/link';
import {useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {CitationCoreProps} from './Citation.contract';
import {useCitationStyles} from './Citation.styles';
import {isAcceptedURL} from './internal/url';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {untrustedImageSource} from '../../platform/src/network/untrusted';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type CitationProps = CitationCoreProps & RNBaseProps;

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

export function Citation({
  source,
  number,
  variant = 'label',
  ...base
}: CitationProps): React.JSX.Element {
  useInspectable('Citation', base, variant);
  const selfAlign = useContentAlignSelf();
  const s = useCitationStyles();
  const strings = useStrings();
  const openURL = useOpenURL();
  const {title, url, src} = source;
  const accepted = isAcceptedURL(url) ? url : undefined;
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(accepted !== undefined ? ref : NO_TARGET, {
    component: 'Citation',
    hitSlop,
  });
  const tokens = useAstryx().tokens;
  const feedback = usePressFeedback(
    variant === 'number' ? tokens.radius.full : tokens.radius.element,
  );
  const [isFocused, setFocused] = React.useState(false);
  const formatted = formatNumber(strings, number);
  const label =
    variant === 'number'
      ? composeLabel(strings, [formatted, title])
      : composeLabel(strings, [title]);
  const baseProps = baseTargetProps(base);
  const style = [
    s.root,
    selfAlign,
    variant === 'number' ? s.number : s.label,
    variant !== 'number' && Boolean(src) && s.labelWithIcon,
    isFocused && s.focusRing,
    baseProps.style,
  ];

  const content =
    variant === 'number' ? (
      <RNText style={s.numberWords} {...textRamp('supporting')}>
        {formatted}
      </RNText>
    ) : (
      <>
        {src ? (
          <View style={s.iconWrap}>
            <Image
              source={untrustedImageSource(src)}
              style={s.icon}
              accessible={false}
            />
          </View>
        ) : null}
        <RNText
          style={s.words}
          numberOfLines={1}
          ellipsizeMode="tail"
          {...textRamp('supporting')}>
          {title}
        </RNText>
      </>
    );

  if (accepted === undefined) {
    return (
      <View
        {...screenReaderElementProps()}
        accessibilityRole="text"
        accessibilityLabel={label}
        {...baseProps}
        style={style}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => openURL(accepted)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      android_ripple={feedback.androidRipple}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={style}>
      {state => (
        <>
          {content}
          {feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
