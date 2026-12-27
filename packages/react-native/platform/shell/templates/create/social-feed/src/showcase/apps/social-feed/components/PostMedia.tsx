// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PostMedia: a post's photos edge to edge — one photo at its own ratio, a collage of two (side by side) or three (one
 * large, two stacked), or an album of four or more as the library's Pager (one photo per page, sideways swipes; at the
 * first page a swipe from the edge is the native back swipe) with the library's PageDots under it. Art is the
 * library's procedural, token-aware PlaceholderArt. A tap opens the post (its comments sheet); a touch-and-hold opens
 * the post's menu through the library's ContextMenu (the photos lift as the system preview; R1, R2, R10).
 *
 * LinkCard: a shared link's preview — the library LinkPreview (art 1.91:1, the domain and the title on the muted
 * surface, one link press target). The demo makes no network calls, so its LinkProvider (the app's link handling) says
 * so in a notice instead of opening the address.
 */
import React, {useCallback, useState} from 'react';
import {View} from 'react-native';
import {LinkProvider} from '@astryxdesign/react-native';
import {PageDots, Pager} from '../../../shared/Pager';
import {LinkPreview} from '../../../../local-components/LinkPreview';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {person} from '../data';
import type {Art, LinkPreview as LinkPreviewData, Post} from '../data';
import {useSocialNav} from '../routes';
import {STRINGS} from '../strings';
import {PressRegion} from '../_standins/PressRegion';
import {PostContextMenu, usePostMenuItems} from './PostMenu';

/** The link preview's art ratio (the platforms' shared-link card). */
export const LINK_RATIO = 1.91;

const useMediaStyles = createStyles(a => {
  const {space, size} = a.tokens;
  const gutter = size.borderWidth * 2;
  return {
    row: {flexDirection: 'row', gap: gutter},
    half: {flex: 1},
    stackCol: {flex: 1, gap: gutter},
    dots: {alignItems: 'center', paddingTop: space.s2},
  };
});

function Photo({
  art,
  label,
  onPress,
  testID,
  ratio,
}: {
  art: Art;
  label: string;
  onPress: () => void;
  testID: string;
  ratio?: number;
}): React.JSX.Element {
  return (
    <PressRegion
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      radius={0}
      testID={testID}>
      <PlaceholderArt seed={String(art.seed)} ratio={ratio ?? art.ratio} />
    </PressRegion>
  );
}

export function PostMedia({
  post,
  testID,
}: {
  post: Post;
  testID: string;
}): React.JSX.Element | null {
  const s = useMediaStyles();
  const nav = useSocialNav();
  const menuFor = usePostMenuItems();
  const [page, setPage] = useState(1);
  const count = post.media.length;
  if (count === 0) {
    return null;
  }
  const author = person(post.authorId);
  const open = () => nav.openComments(post.id);
  const label = (index: number) =>
    count > 1
      ? formatMessage(STRINGS.postPhoto, {
          index: index + 1,
          count,
          name: author.name,
        })
      : formatMessage(STRINGS.postPhotoSingle, {name: author.name});
  const photo = (index: number, ratio?: number) => (
    <Photo
      key={index}
      art={post.media[index]!}
      label={label(index)}
      onPress={open}
      testID={`${testID}-photo-${index}`}
      {...(ratio !== undefined ? {ratio} : null)}
    />
  );

  let body: React.ReactNode;
  if (count === 1) {
    body = photo(0);
  } else if (count === 2) {
    body = (
      <View style={s.row}>
        <View style={s.half}>{photo(0, 1 / 2)}</View>
        <View style={s.half}>{photo(1, 1 / 2)}</View>
      </View>
    );
  } else if (count === 3) {
    body = (
      <View style={s.row}>
        <View style={s.half}>{photo(0, 1 / 2)}</View>
        <View style={s.stackCol}>
          {photo(1, 1)}
          {photo(2, 1)}
        </View>
      </View>
    );
  } else {
    body = (
      <Pager
        page={page}
        onPageChange={setPage}
        label={formatMessage(STRINGS.postPhotos, {name: author.name})}
        id={`${testID}-pager`}>
        {post.media.map((_, index) => photo(index, 1))}
      </Pager>
    );
  }

  return (
    <View testID={`${testID}-media`}>
      <PostContextMenu
        items={menuFor(post, 'media')}
        id={`${testID}-media-menu`}>
        {body}
      </PostContextMenu>
      {count > 3 ? (
        // Drawn only: the Pager's own page control reads the page to screen readers.
        <View
          style={s.dots}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID={`${testID}-dots-frame`}>
          <PageDots
            size="sm"
            page={page}
            totalPages={count}
            id={`${testID}-dots`}
          />
        </View>
      ) : null}
    </View>
  );
}

export function LinkCard({
  link,
  testID,
}: {
  link: LinkPreviewData;
  testID: string;
}): React.JSX.Element {
  const notify = useNotify();
  const open = useCallback(() => notify(STRINGS.linkOpenSoon), [notify]);
  return (
    <LinkProvider component={open}>
      <LinkPreview
        href={`https://${link.domain}/`}
        title={link.title}
        domain={link.domain}
        variant="muted"
        media={<PlaceholderArt seed={String(link.seed)} ratio={LINK_RATIO} />}
        id={testID}
      />
    </LinkProvider>
  );
}
