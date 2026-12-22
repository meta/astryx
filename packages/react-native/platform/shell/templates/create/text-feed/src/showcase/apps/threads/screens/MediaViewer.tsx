// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The photo viewer (`Media`, a `fullScreenModal`, dark through the library MediaTheme): a post's photos one per page in
 * the library Pager (swipe between them; its own screen-reader page control), the library PageDots under them, the
 * author and the page count on top, and a Close button (rulebook R19: a non-gesture way out). It opens at the photo
 * that was tapped. A fullScreenModal has no swipe-down dismissal on iOS; Close is the way out (gap ledger).
 */
import React, {useState} from 'react';
import {View} from 'react-native';
import {IconButton, MediaTheme, Text} from '@astryxdesign/react-native';
import {PageDots, Pager} from '../../../shared/Pager';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {person} from '../data';
import type {TextFeedRootParams} from '../routes';
import {useTextFeedStore} from '../store';
import {STRINGS} from '../strings';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

const useViewerStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: a.tokens.color.backgroundBody},
    // Close over the photo: a 44 pt glass circle 16 pt from the edge (Showcase icon-button references).
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s3,
      paddingHorizontal: space.s4,
      paddingBottom: space.s2,
    },
    barWords: {flex: 1},
    pager: {flex: 1, justifyContent: 'center'},
    page: {justifyContent: 'center'},
    dots: {alignItems: 'center', paddingTop: space.s3},
  };
});

export function MediaViewer({
  route,
  navigation,
}: StackScreenProps<TextFeedRootParams, 'Media'>): React.JSX.Element {
  const s = useViewerStyles();
  const insets = useSafeAreaInsets();
  const {findPost} = useTextFeedStore();
  const post = findPost(route.params.postId);
  const media = post?.media ?? [];
  const [page, setPage] = useState(
    Math.min(media.length, route.params.index + 1),
  );
  const name = post ? person(post.authorId).name : '';
  return (
    <MediaTheme mode="dark">
      <View
        style={[s.root, {paddingTop: insets.top, paddingBottom: insets.bottom}]}
        testID="threads-media">
        <View style={s.bar}>
          <IconButton
            label={STRINGS.close}
            icon="close"
            variant="ghost"
            surface="glass"
            onClick={() => navigation.goBack()}
            id="threads-media-close"
          />
          <View style={s.barWords}>
            <Text weight="semibold">{name}</Text>
            {media.length > 1 ? (
              <Text type="supporting" color="secondary">
                {formatMessage(STRINGS.pageOf, {
                  index: page,
                  count: media.length,
                })}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={s.pager}>
          <Pager
            page={page}
            onPageChange={setPage}
            label={formatMessage(STRINGS.photosBy, {name})}
            id="threads-media-pager">
            {media.map((art, index) => (
              <View
                key={art.seed}
                style={s.page}
                accessible
                accessibilityRole="image"
                accessibilityLabel={formatMessage(STRINGS.photoOf, {
                  index: index + 1,
                  count: media.length,
                  name,
                })}>
                <PlaceholderArt seed={String(art.seed)} ratio={art.ratio} />
              </View>
            ))}
          </Pager>
          {media.length > 1 ? (
            <View
              style={s.dots}
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants">
              <PageDots
                page={page}
                totalPages={media.length}
                id="threads-media-dots"
              />
            </View>
          ) : null}
        </View>
      </View>
    </MediaTheme>
  );
}
