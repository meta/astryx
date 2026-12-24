// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  BottomSheet,
  Button,
  Divider,
  Grid,
  Badge,
  IconButton,
  Item,
  ItemGlyph,
  Text,
  useHaptics,
} from '@astryxdesign/react-native';
import {SearchInput} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {useCopy} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify, useShare} from '../chrome';
import {ME, PEOPLE} from '../data';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {PressRegion} from '../_standins/PressRegion';
import {audienceLabel} from './PostCard';
import {postLink} from './PostMenu';

/** Half height, then full (tallest first: index 0 is full, 1 the half stop). */
export const SHARE_SNAP_POINTS: number[] = [0.5];
export const SHARE_HALF = 1;
export const SHARE_FULL = 0;

const useShareStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    header: {
      paddingBottom: space.s2,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
    },
    searchField: {flex: 1},
    section: {paddingTop: space.s2, paddingBottom: space.s2},
    person: {alignItems: 'center', gap: space.s1, paddingVertical: space.s2},
    send: {paddingTop: space.s3},
  };
});

/** The people the sheet offers, filtered by the search (pure; exported for tests). */
export function sharePeople(query: string): typeof PEOPLE {
  const q = query.trim().toLowerCase();
  const everyone = PEOPLE.filter(item => item.id !== ME.id);
  return q
    ? everyone.filter(item => item.name.toLowerCase().includes(q))
    : everyone.slice(0, 12);
}

export function ShareSheet(): React.JSX.Element {
  const s = useShareStyles();
  const haptics = useHaptics();
  const notify = useNotify();
  const {postId, closeShare} = useShare();
  const {findPost} = useSocialStore();
  const post = postId ? findPost(postId) : undefined;
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [detentIndex, setDetentIndex] = useState(SHARE_HALF);
  const copy = useCopy({onCopied: () => notify(STRINGS.linkCopied)});

  // Each opening starts clean, at the half stop.
  useEffect(() => {
    if (!postId) {
      return;
    }
    setQuery('');
    setPicked([]);
    setDetentIndex(SHARE_HALF);
  }, [postId]);

  const people = useMemo(() => sharePeople(query), [query]);
  const toggle = (id: string) =>
    setPicked(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id],
    );
  const done = (message: string) => {
    haptics.outcome('success');
    closeShare();
    notify(message);
  };
  const send = () =>
    done(
      picked.length === 1
        ? formatMessage(STRINGS.shareSentOne, {
            name: PEOPLE.find(item => item.id === picked[0])!.name,
          })
        : formatMessage(STRINGS.shareSent, {count: picked.length}),
    );

  return (
    <BottomSheet
      label={STRINGS.shareTitle}
      isOpen={post !== undefined}
      onOpenChange={isOpen => {
        if (!isOpen) {
          closeShare();
        }
      }}
      height="tall"
      snapPoints={SHARE_SNAP_POINTS}
      detentIndex={detentIndex}
      onDetentChange={setDetentIndex}
      padding={4}
      header={
        <View style={s.header}>
          <View style={s.searchField}>
            <SearchInput
              label={STRINGS.shareSearch}
              placeholder={STRINGS.shareSearch}
              value={query}
              onChange={setQuery}
              onFocus={() => setDetentIndex(SHARE_FULL)}
              id="social-share-search"
            />
          </View>
          {/* The header owns the sheet's toolbar (no Close beside the grabber), so it carries the way out (R19): the
              sheet's own glass Close (a 44 pt glass circle, the library's sheet Close look). */}
          <IconButton
            label={STRINGS.commentsClose}
            icon="close"
            variant="ghost"
            surface="glass"
            size="lg"
            onClick={closeShare}
            id="social-share-close"
          />
        </View>
      }
      id="social-share">
      <View style={s.section}>
        <Text type="label" weight="semibold">
          {STRINGS.shareSendTo}
        </Text>
      </View>
      {people.length === 0 ? (
        <Text color="secondary">
          {formatMessage(STRINGS.shareNoPeople, {query: query.trim()})}
        </Text>
      ) : (
        <Grid columns={4} gap={1}>
          {people.map(item => {
            const isPicked = picked.includes(item.id);
            return (
              <PressRegion
                key={item.id}
                style={s.person}
                onPress={() => toggle(item.id)}
                accessibilityRole="checkbox"
                accessibilityLabel={item.name}
                accessibilityState={{checked: isPicked}}
                testID={`social-share-person-${item.id}`}>
                {isPicked ? (
                  <Badge glyph="check" variant="info" placement="bottom-end">
                    <Avatar name={item.name} alt="" size={60} tooltip={false} />
                  </Badge>
                ) : (
                  <Avatar name={item.name} alt="" size={60} tooltip={false} />
                )}
                <Text type="supporting" justify="center" maxLines={2}>
                  {item.name}
                </Text>
              </PressRegion>
            );
          })}
        </Grid>
      )}
      {picked.length > 0 ? (
        <View style={s.send}>
          <Button
            label={
              picked.length === 1
                ? STRINGS.shareSend
                : formatMessage(STRINGS.shareSendCount, {count: picked.length})
            }
            variant="primary"
            width="fill"
            onClick={send}
            id="social-share-send"
          />
        </View>
      ) : null}
      <View style={s.section}>
        <Divider />
      </View>
      <Item
        label={STRINGS.shareNow}
        description={formatMessage(STRINGS.shareNowDescription, {
          audience: audienceLabel('friends').toLowerCase(),
        })}
        startContent={<ItemGlyph icon="social:globe" tone="blue" />}
        onClick={() => done(STRINGS.shareShared)}
        id="social-share-now"
      />
      <Item
        label={STRINGS.shareToGroup}
        startContent={<ItemGlyph icon="social:groups" tone="green" />}
        onClick={() => notify(STRINGS.notInDemo)}
        id="social-share-group"
      />
      <Item
        label={STRINGS.shareCopyLink}
        startContent={<ItemGlyph icon="copy" tone="gray" />}
        onClick={() => {
          if (post) {
            copy.copy(postLink(post));
          }
          closeShare();
        }}
        id="social-share-copy"
      />
    </BottomSheet>
  );
}
