// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Channel: the banner (the library's PlaceholderArt in the channel's tone), the avatar, name, handle · subscribers ·
 * videos, its one-line about and Subscribe, then a tab strip (the library's TabList: Home, Videos, About). Home leads
 * with the newest video as a card, then the channel's most viewed; Videos lists them newest first; About holds the
 * description and the channel's facts (the library's MetadataList).
 */
import React, {useMemo, useState} from 'react';
import {Platform, ScrollView, View} from 'react-native';
import {
  Avatar,
  Button,
  Heading,
  MetadataList,
  MetadataListItem,
  Tab,
  TabList,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useMiniClearance} from '../chrome';
import {channel, channelVideos, compactCount} from '../data';
import type {VideoRootParams} from '../routes';
import {useVideoStore} from '../store';
import {STRINGS} from '../strings';
import {VideoCard, VideoRow} from '../components/VideoCard';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

type ChannelTab = 'home' | 'videos' | 'about';

const useChannelStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundBody},
    banner: {paddingHorizontal: space.s4, paddingTop: space.s2},
    header: {
      alignItems: 'center',
      gap: space.s2,
      paddingHorizontal: space.s4,
      paddingTop: space.s4,
      paddingBottom: space.s3,
    },
    tabs: {paddingTop: space.s1},
    section: {paddingTop: space.s4, gap: space.s1},
    heading: {paddingHorizontal: space.s4, paddingBottom: space.s1},
    about: {paddingHorizontal: space.s4, paddingTop: space.s4, gap: space.s5},
  };
});

export function ChannelScreen({
  route,
}: StackScreenProps<VideoRootParams, 'Channel'>): React.JSX.Element {
  const a = useAstryx();
  const s = useChannelStyles();
  const {clearance} = useMiniClearance();
  // iOS (Astryx router): the stack host finds the screen's scroll view only by its scroll target; Android keeps its props.
  const scroll = useScreenScrollProps();
  // The end already clears the bottom safe area once (Android: the screen's padding pads the navigation bar; iOS: the
  // automatic adjustment insets it), and src/nav keeps it clear of the floating tools button (at least its room, never
  // added on top), so ours is only the docked mini player's room and the gap there.
  const bottom = clearance + a.tokens.space.s4;
  const contentStyle = useScreenContentStyle(
    useMemo(() => ({paddingBottom: bottom}), [bottom]),
  );
  const {state, dispatch} = useVideoStore();
  const [tab, setTab] = useState<ChannelTab>('home');
  const ch = channel(route.params.channelId);
  const videos = channelVideos(ch.id).filter(item => !state.hidden[item.id]);
  const popular = [...videos].sort((x, y) => y.views - x.views);
  const isSubscribed = state.subscribed[ch.id] === true;
  const subscribers = formatMessage(STRINGS.subscribers, {
    count: compactCount(ch.subscribers),
  });
  const videoCount = formatMessage(STRINGS.videoCount, {count: videos.length});

  return (
    <ScrollView
      {...(Platform.OS === 'ios' ? scroll : null)}
      style={s.root}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={contentStyle}
      testID="video-channel">
      <View style={s.banner}>
        <PlaceholderArt
          seed={`${ch.id}-banner`}
          ratio={4}
          recipe="horizon"
          tone={ch.tone}
          radius="container"
        />
      </View>
      <View style={s.header}>
        <Avatar name={ch.name} size={72} tooltip={false} />
        <Heading level={3} accessibilityLevel={1}>
          {ch.name}
        </Heading>
        <Text type="supporting" color="secondary">
          {formatMessage(STRINGS.channelStats, {
            handle: ch.handle,
            subscribers,
            videos: videoCount,
          })}
        </Text>
        <Text type="supporting" maxLines={1}>
          {ch.about}
        </Text>
        <Button
          label={isSubscribed ? STRINGS.subscribed : STRINGS.subscribe}
          variant={isSubscribed ? 'secondary' : 'primary'}
          width="fill"
          {...(isSubscribed ? {icon: 'bell' as const} : null)}
          onClick={() => dispatch({type: 'toggleSubscribed', channelId: ch.id})}
          id="video-channel-subscribe"
        />
      </View>
      <View style={s.tabs}>
        <TabList
          value={tab}
          onChange={value => setTab(value as ChannelTab)}
          layout="fill"
          hasDivider
          id="video-channel-tabs">
          <Tab value="home" label={STRINGS.tabHome} />
          <Tab value="videos" label={STRINGS.tabVideos} />
          <Tab value="about" label={STRINGS.tabAbout} />
        </TabList>
      </View>
      {tab === 'home' ? (
        <View style={s.section} testID="video-channel-home">
          {videos[0] ? (
            <VideoCard
              item={videos[0]}
              testID={`video-channel-featured-${videos[0].id}`}
            />
          ) : null}
          <View style={s.heading}>
            <Heading level={5}>{STRINGS.popular}</Heading>
          </View>
          {popular.map(item => (
            <VideoRow
              key={item.id}
              item={item}
              withChannel={false}
              testID={`video-channel-popular-${item.id}`}
            />
          ))}
        </View>
      ) : null}
      {tab === 'videos' ? (
        <View style={s.section} testID="video-channel-videos">
          {videos.map(item => (
            <VideoRow
              key={item.id}
              item={item}
              withChannel={false}
              testID={`video-channel-video-${item.id}`}
            />
          ))}
        </View>
      ) : null}
      {tab === 'about' ? (
        <View style={s.about} testID="video-channel-about">
          <Text type="body">{ch.about}</Text>
          <MetadataList columns="single">
            <MetadataListItem label={STRINGS.handle}>
              <Text>{ch.handle}</Text>
            </MetadataListItem>
            <MetadataListItem label={STRINGS.joined}>
              <Text>{ch.joined}</Text>
            </MetadataListItem>
            <MetadataListItem label={STRINGS.totalViews}>
              <Text>{compactCount(ch.totalViews)}</Text>
            </MetadataListItem>
            <MetadataListItem label={STRINGS.location}>
              <Text>{ch.location}</Text>
            </MetadataListItem>
          </MetadataList>
        </View>
      ) : null}
    </ScrollView>
  );
}
