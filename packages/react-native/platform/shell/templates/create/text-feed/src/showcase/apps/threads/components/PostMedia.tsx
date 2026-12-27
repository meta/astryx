// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PostMedia: a post's photos. One photo shows at the text column's width in its own ratio; two to four are a
 * horizontal row (the library Carousel, snapping) that runs to the screen's trailing edge, each photo the same height
 * and its own width. Every photo is library PlaceholderArt (procedural, from the theme's tokens) in a press region that
 * opens the photo viewer (`Media`, the library Pager) at that photo. A sideways drag scrolls the row and never opens a
 * photo or the post (the press controller cancels on travel; R6, R7).
 */
import React from 'react';
import {useWindowDimensions, View} from 'react-native';
import {Carousel, useAstryx} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import type {Media} from '../data';
import {useTextFeedNav} from '../routes';
import {STRINGS} from '../strings';
import {PressableArea} from '../_standins/PressableArea';

/** A row of photos is this share of the window's width tall (a text feed's strip). */
export const STRIP_HEIGHT_SHARE = 0.56;

const useMediaStyles = createStyles(a => ({
  single: {overflow: 'hidden', borderRadius: a.tokens.radius.container},
  strip: {marginEnd: -a.tokens.space.s4},
  cell: {overflow: 'hidden', borderRadius: a.tokens.radius.container},
}));

export interface PostMediaProps {
  postId: string;
  authorName: string;
  media: readonly Media[];
  testID: string;
}

export function PostMedia({
  postId,
  authorName,
  media,
  testID,
}: PostMediaProps): React.JSX.Element | null {
  const a = useAstryx();
  const s = useMediaStyles();
  const nav = useTextFeedNav();
  const {width} = useWindowDimensions();
  if (media.length === 0) {
    return null;
  }
  const label = (index: number) =>
    media.length > 1
      ? formatMessage(STRINGS.photoOf, {
          index: index + 1,
          count: media.length,
          name: authorName,
        })
      : formatMessage(STRINGS.photoSingle, {name: authorName});
  if (media.length === 1) {
    const art = media[0]!;
    return (
      <PressableArea
        style={s.single}
        radius={a.tokens.radius.container}
        onPress={() => nav.openMedia(postId, 0)}
        accessibilityLabel={label(0)}
        testID={`${testID}-photo-0`}>
        <PlaceholderArt seed={String(art.seed)} ratio={art.ratio} />
      </PressableArea>
    );
  }
  const height = Math.round(width * STRIP_HEIGHT_SHARE);
  return (
    <View style={s.strip} testID={`${testID}-strip`}>
      <Carousel
        hasButtons={false}
        hasEdgeFade={false}
        hasSnap
        gap={1.5}
        padding={0}
        id={`${testID}-carousel`}>
        {media.map((art, index) => (
          <PressableArea
            key={art.seed}
            style={[s.cell, {height, width: Math.round(height * art.ratio)}]}
            radius={a.tokens.radius.container}
            onPress={() => nav.openMedia(postId, index)}
            accessibilityLabel={label(index)}
            testID={`${testID}-photo-${index}`}>
            <PlaceholderArt seed={String(art.seed)} ratio={art.ratio} />
          </PressableArea>
        ))}
      </Carousel>
    </View>
  );
}
