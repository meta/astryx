// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMegaMenuFeaturedCard — the standard card for TopNavMegaMenu's featured slot (core TopNavMegaMenuFeaturedCard).
 * @input title, description, image (URL), imageAlt, linkLabel, linkHref, children; id/isHidden
 * @output A muted card: [image] then the body [title (header), description, CTA link, custom content]
 * @position TopNavMegaMenu `featured`: beside the items in the bar's panel, below them in the sheet and in MobileNav
 * RN/system control: React Native `View` + RN `Image` (`cover`); the CTA is B06 Link (its hit floor, role and opener).
 *   B11 Card was considered but is not in this batch's dependencies; the card is drawn from tokens.
 * Image: drawn only for a URL the shared navigation rule accepts (javascript:, vbscript:, data:text/html are dropped).
 *   Without imageAlt it is decorative and hidden from screen readers (core: alt="" and aria-hidden); with imageAlt it is
 *   an image element named by it. Choosing the CTA also closes the mega menu.
 */
import React from 'react';
import {Image, Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {isAcceptedHref} from '../internal/href';
import {Link} from '../Link/Link';
import {textRamp} from '../theme/typography';
import {useMegaMenu} from './internal/context';
import type {TopNavMegaMenuFeaturedCardCoreProps} from './TopNavMegaMenuFeaturedCard.contract';
import {useTopNavMegaMenuFeaturedCardStyles} from './TopNavMegaMenuFeaturedCard.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type TopNavMegaMenuFeaturedCardProps =
  TopNavMegaMenuFeaturedCardCoreProps & RNBaseProps;

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;

export function TopNavMegaMenuFeaturedCard({
  title,
  description,
  image,
  imageAlt,
  linkLabel,
  linkHref,
  children,
  ...base
}: TopNavMegaMenuFeaturedCardProps): React.JSX.Element {
  useInspectable('TopNavMegaMenuFeaturedCard', base);
  const s = useTopNavMegaMenuFeaturedCardStyles();
  const mega = useMegaMenu();
  const baseProps = baseTargetProps(base);
  const hasImage = image !== undefined && image !== '' && isAcceptedHref(image);
  const hasAlt = imageAlt !== undefined && imageAlt !== '';
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      {hasImage ? (
        <Image
          source={{uri: image}}
          resizeMode="cover"
          style={s.image}
          {...(hasAlt
            ? {
                ...screenReaderElementProps(),
                accessibilityRole: 'image' as const,
                accessibilityLabel: imageAlt,
              }
            : {
                accessible: false,
                accessibilityElementsHidden: true,
                importantForAccessibility: 'no-hide-descendants' as const,
              })}
          {...(base.id !== undefined ? {testID: `${base.id}-image`} : null)}
        />
      ) : null}
      <View style={s.body}>
        <RNText
          style={s.title}
          accessibilityRole="header"
          {...textRamp('label')}>
          {title}
        </RNText>
        {description !== undefined && description !== '' ? (
          <RNText style={s.description} {...textRamp('supporting')}>
            {description}
          </RNText>
        ) : null}
        {linkLabel !== undefined && linkLabel !== '' ? (
          <Link
            {...(linkHref !== undefined ? {href: linkHref} : null)}
            onClick={() => mega?.close()}
            isStandalone
            {...(base.id !== undefined ? {id: `${base.id}-link`} : null)}>
            {linkLabel}
          </Link>
        ) : null}
        {isPresent(children) ? children : null}
      </View>
    </View>
  );
}
TopNavMegaMenuFeaturedCard.astryxPart = 'TopNavMegaMenuFeaturedCard';
