// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LinkPreview — a shared link's card: the preview art, the site, the title, one press target that opens the address.
 * @input href, title, domain, description, media, variant, onClick, isDisabled; id/isHidden
 * @output a ClickableCard (padding 0, so the media meets the corners): the media full width, then the domain in
 *   supporting secondary text, the title semibold (two lines) and the description (two lines); four lines each at large
 *   text sizes (useStackAtLargeText)
 * @position a post or a message that shares a link; a list of saved links
 * RN/system control: none (React Native has no link-preview view; iOS LPLinkView fetches metadata itself, which a demo
 *   with no network calls cannot use). Library ClickableCard, so the shared press controller decides activation and the
 *   card reads as one link named "title, domain".
 * Opening: onClick, then the address through the app's link handling (LinkProvider; default React Native `Linking`), as
 *   ClickableCard's `href`; an address the navigation rule rejects opens nothing (the card is then a button).
 */
import React from 'react';
import {View} from 'react-native';
import {
  ClickableCard,
  composeLabel,
  Text,
  useStackAtLargeText,
  useStrings,
} from '@astryxdesign/react-native';
import type {RNBaseProps} from '../contract/base';
import type {LinkPreviewCoreProps} from './LinkPreview.contract';
import {useLinkPreviewStyles} from './LinkPreview.styles';
import {pressHandler} from '../internal/pressProps';

export type LinkPreviewProps = LinkPreviewCoreProps & RNBaseProps;

/** The host of an address without `www.` (`https://www.example.com/a` → `example.com`), or '' when it has none. */
export function linkDomain(href: string): string {
  const match = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/?#]*@)?([^/?#:]+)/i.exec(
    href.trim(),
  );
  return match ? match[1]!.toLowerCase().replace(/^www\./, '') : '';
}

export function LinkPreview({
  href,
  title,
  domain,
  description,
  media,
  variant = 'default',
  onClick: onClickProp,
  onPress,
  isDisabled = false,
  ...base
}: LinkPreviewProps): React.JSX.Element {
  const onClick = pressHandler(onPress, onClickProp);
  const s = useLinkPreviewStyles();
  const strings = useStrings();
  const site = domain ?? linkDomain(href);
  const hasMedia = media !== undefined && media !== null && media !== false;
  // Disabled: every line in the disabled ink (core's disabled card words; the lines set their own colour, so they do not
  // pick up the card's surrounding disabled ink by themselves).
  // Two lines each for the title and the description; at large text sizes (AX1 and above) four, so a phone-width card
  // still says what the page is instead of "How to build a wood-fired bread oven in a…" (A3 #1).
  const lines = useStackAtLargeText() ? 4 : 2;
  return (
    <ClickableCard
      {...base}
      label={composeLabel(strings, [title, site])}
      href={href}
      padding={0}
      variant={variant}
      isDisabled={isDisabled}
      {...(onClick ? {onClick} : null)}>
      {hasMedia ? media : null}
      <View style={s.words}>
        {site !== '' ? (
          <Text
            type="supporting"
            color={isDisabled ? 'disabled' : 'secondary'}
            maxLines={1}>
            {site}
          </Text>
        ) : null}
        <Text
          weight="semibold"
          maxLines={lines}
          {...(isDisabled ? {color: 'disabled' as const} : null)}>
          {title}
        </Text>
        {description !== undefined && description !== '' ? (
          <Text
            type="supporting"
            color={isDisabled ? 'disabled' : 'secondary'}
            maxLines={lines}>
            {description}
          </Text>
        ) : null}
      </View>
    </ClickableCard>
  );
}

LinkPreview.astryxPart = 'LinkPreview';
