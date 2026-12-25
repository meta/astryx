// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The queue: a form sheet route with detents (half and full, a grabber; `sheetOptions`), opened from Now
 * Playing. The current track, Shuffle and Repeat toggles (library ToggleButtons with the built-in `shuffle` and
 * `repeat` icons; there is no repeat-one glyph, so Repeat One keeps the repeat icon and says so in its words), then
 * "Playing Next" — tap a row to jump to it; swipe right for Play Next (moves it to the top), left to Remove. Edit switches the rows to Move Up / Move Down / Remove buttons:
 * an approximation of the platforms' drag handles (reorder by drag is not built; see the gap file).
 * Moving and removing rows animate as Apple Music's queue does: the next layout pass is a native layout animation
 * (queueEdit), so the rows slide to their new places and a removed row fades as the rows below close up (each row
 * draws on its own opaque surface fill, so rows passing each other cover one another as UIKit cells do); no per-frame
 * JS, and no animation under Reduce Motion. Partial on Android: React Native's New Architecture runs layout animations
 * there only when its `enableLayoutAnimationsOnAndroid` native flag is on (off by default), so Android still cuts.
 */
import React, {useState} from 'react';
import {
  LayoutAnimation,
  ScrollView,
  View,
  type LayoutAnimationConfig,
} from 'react-native';
import {
  Button,
  Heading,
  HStack,
  IconButton,
  List,
  ListItem,
  Text,
  ToggleButton,
  useAstryx,
  useMotion,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {asListRow, RowArt} from '../components';
import {albumOf, artistOf, trackById} from '../data';
import {useCurrentTrack, usePlayer, usePlayerStore} from '../PlayerContext';
import {STRINGS} from '../strings';
import {useMusicStyles} from '../styles';
import {sourceLabel} from './NowPlaying';
import {useSafeAreaInsets} from '../../../../nav';

/**
 * The queue edit's layout animation: rows that stay slide to their new frames (update) and a removed row fades out
 * (delete). No create entry, so nothing fades in: a cross-fade of rows that keep their identity would dip the list
 * through the background for a frame (the Gallery delete reflow's near-blank frame), and here every row that stays
 * keeps its key and its native view, so it moves instead.
 */
export function queueEditAnimation(duration: number): LayoutAnimationConfig {
  return {
    duration,
    update: {type: LayoutAnimation.Types.easeInEaseOut},
    delete: {
      type: LayoutAnimation.Types.easeInEaseOut,
      property: LayoutAnimation.Properties.opacity,
    },
  };
}

/** Runs a queue edit with the native layout animation (none under Reduce Motion). */
function useQueueEdit(): (change: () => void) => void {
  const motion = useMotion();
  return (change: () => void) => {
    if (!motion.reduced) {
      LayoutAnimation.configureNext(queueEditAnimation(motion.duration));
    }
    change();
  };
}

const QueueRow = asListRow(function QueueRowView({
  trackId,
  position,
  isEditing,
  isFirst,
  isLast,
}: {
  trackId: string;
  position: number;
  isEditing: boolean;
  isFirst: boolean;
  isLast: boolean;
}): React.JSX.Element {
  const s = useMusicStyles();
  const store = usePlayerStore();
  const edit = useQueueEdit();
  const track = trackById(trackId);
  const album = albumOf(track);
  const art = <RowArt seed={album.artSeed} tone={album.tone} />;
  if (isEditing) {
    return (
      <View style={s.queueRowFill}>
        <ListItem
          id={`music-queue-row-${position}`}
          label={track.title}
          description={artistOf(track).name}
          startContent={art}
          endContent={
            <View style={s.reorder}>
              <IconButton
                icon="arrowUp"
                label={`${STRINGS.moveUp}, ${track.title}`}
                variant="ghost"
                size="sm"
                isDisabled={isFirst}
                onClick={() => edit(() => store.moveUpcoming(position, -1))}
              />
              <IconButton
                icon="arrowDown"
                label={`${STRINGS.moveDown}, ${track.title}`}
                variant="ghost"
                size="sm"
                isDisabled={isLast}
                onClick={() => edit(() => store.moveUpcoming(position, 1))}
              />
              <IconButton
                icon="close"
                label={formatMessage(STRINGS.removeNamed, {title: track.title})}
                variant="destructive"
                size="sm"
                onClick={() => edit(() => store.removeUpcoming(position))}
              />
            </View>
          }
        />
      </View>
    );
  }
  return (
    <View style={s.queueRowFill}>
      <ListItem
        id={`music-queue-row-${position}`}
        label={track.title}
        description={artistOf(track).name}
        startContent={art}
        onClick={() => store.jumpTo(position)}
        swipeActions={{
          leading: isFirst
            ? []
            : [
                {
                  id: 'next',
                  label: STRINGS.playNext,
                  variant: 'accent',
                  onActivate: () => edit(() => store.moveToNext(position)),
                },
              ],
          trailing: [
            {
              id: 'remove',
              label: STRINGS.remove,
              variant: 'destructive',
              hasRemoval: true,
              onActivate: () => edit(() => store.removeUpcoming(position)),
            },
          ],
        }}
      />
    </View>
  );
});

export function QueueSheet(): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const store = usePlayerStore();
  const insets = useSafeAreaInsets();
  const {track, album, artist} = useCurrentTrack();
  const queue = usePlayer(state => state.queue);
  const index = usePlayer(state => state.index);
  const isShuffled = usePlayer(state => state.isShuffled);
  const repeat = usePlayer(state => state.repeat);
  const source = usePlayer(state => state.source);
  const [isEditing, setEditing] = useState(false);
  const upcoming = queue.slice(index + 1);
  const clearanceBelow = a.tokens.space.s10;
  return (
    <ScrollView
      nestedScrollEnabled
      testID="music-queue"
      contentContainerStyle={[
        s.queueContent,
        {paddingBottom: insets.bottom + clearanceBelow},
      ]}>
      <View style={s.queueHeader}>
        <View style={s.rowArt}>
          <RowArt seed={album.artSeed} tone={album.tone} />
        </View>
        <View style={s.npTitleWords}>
          <Text type="label" maxLines={1}>
            {track.title}
          </Text>
          <Text type="supporting" color="secondary" maxLines={1}>
            {artist.name}
          </Text>
        </View>
      </View>
      <View style={s.queueToggles}>
        <ToggleButton
          label={STRINGS.shuffle}
          icon="shuffle"
          isPressed={isShuffled}
          onPressedChange={() => store.toggleShuffle()}
          size="sm"
          value="shuffle"
          id="music-queue-shuffle">
          {STRINGS.shuffle}
        </ToggleButton>
        <ToggleButton
          label={repeat === 'one' ? STRINGS.repeatOne : STRINGS.repeat}
          icon="repeat"
          isPressed={repeat !== 'off'}
          onPressedChange={() => store.cycleRepeat()}
          size="sm"
          value="repeat"
          id="music-queue-repeat">
          {repeat === 'one' ? STRINGS.repeatOne : STRINGS.repeat}
        </ToggleButton>
      </View>
      {/* A library stack centres Edit on the two header lines: outside one, a content-width Button sits at the row's top. */}
      <HStack hAlign="between" vAlign="center" gap={2} paddingInline={4}>
        <View style={s.npTitleWords}>
          <Heading level={1} type="display-3">
            {STRINGS.playingNext}
          </Heading>
          <Text type="supporting" color="secondary">
            {formatMessage(STRINGS.playingNextFrom, {
              source: sourceLabel(source),
            })}
          </Text>
        </View>
        {upcoming.length > 1 ? (
          <Button
            label={isEditing ? STRINGS.done : STRINGS.edit}
            variant="ghost"
            size="sm"
            onClick={() => setEditing(on => !on)}
            id="music-queue-edit"
          />
        ) : null}
      </HStack>
      <View style={s.gutter}>
        {upcoming.length === 0 ? (
          <Text type="body" color="secondary">
            {STRINGS.queueEmpty}
          </Text>
        ) : (
          <View>
            <List hasDividers separatorInset="text">
              {upcoming.map((id, i) => (
                <QueueRow
                  key={id}
                  trackId={id}
                  position={index + 1 + i}
                  isEditing={isEditing}
                  isFirst={i === 0}
                  isLast={i === upcoming.length - 1}
                />
              ))}
            </List>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
