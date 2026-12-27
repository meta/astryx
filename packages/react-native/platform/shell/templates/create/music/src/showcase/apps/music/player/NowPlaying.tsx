// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Now Playing: the full-screen player, opened from the mini player (tap, or drag it up) inside the ExpandingPanel
 * stand-in, and dismissed with a drag down, the grabber, Android's back or the escape gesture.
 *
 * Top to bottom: the grabber; large artwork with a high shadow that grows while playing and shrinks when paused (or
 * the timed lyrics, current line highlighted); the title and artist with a More menu; the scrubber (the library Slider:
 * the elapsed and remaining labels follow the thumb live while dragging and the seek lands on release); previous,
 * play/pause and next; the volume slider between speaker glyphs; and the Lyrics toggle, the audio-output picker and the
 * Queue (a form sheet with detents). The fill is the album's tone wash over the surface, so it re-tints per theme.
 * Library pieces: `PlaceholderArt` for the artwork, `IconButton` with the built-in media icons for the transport,
 * `Slider`, `MoreMenu`, `BottomSheet` + `RadioList`; the tool row keeps the MediaButton stand-in (no built-in lyrics,
 * output or queue glyph).
 * Screen reader (R45): when it opens, focus moves to the title (the track and artist); when it closes, focus returns
 * to the mini player that opened it — unless it closed to show an album or artist, where the pushed page takes focus.
 */
import React, {useEffect, useRef, useState} from 'react';
import {
  AccessibilityInfo,
  Animated,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import type {ColorValue, LayoutChangeEvent} from 'react-native';
import {
  BottomSheet,
  EmptyState,
  Heading,
  IconButton,
  MoreMenu,
  RadioList,
  RadioListItem,
  Slider,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {Astryx, DropdownMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable, useMotion} from '@astryxdesign/react-native';
import {useSafeAreaInsets} from '../../../../nav';
import {artSeed} from '../components';
import {CATALOG, playlistById, albumById} from '../data';
import type {MusicTone} from '../data';
import {formatClock, OUTPUT_IDS} from '../player';
import type {OutputId} from '../player';
import {useCurrentTrack, usePlayer, usePlayerStore} from '../PlayerContext';
import {ExpandingPanel, useExpansion} from '../_standins/ExpandingPlayer';
import {MediaButton, mediaGlyphSide} from '../_standins/MediaButton';
import {MediaGlyph} from '../_standins/MediaGlyph';
import {STRINGS} from '../strings';
import {useMusicStyles} from '../styles';

/** The artwork's scale while paused (the platform players shrink it). */
export const PAUSED_ART_SCALE = 0.82;

const OUTPUT_LABELS: Record<OutputId, string> = {
  phone: STRINGS.outputPhone,
  headphones: STRINGS.outputHeadphones,
  'living-room': STRINGS.outputLivingRoom,
  kitchen: STRINGS.outputKitchen,
};

/** The panel's fill: the album tone's background token over the surface (re-tints per theme and mode). */
export function toneWash(
  a: Astryx,
  tone: MusicTone,
): {surface: ColorValue; wash: ColorValue} {
  const name =
    `background${tone.charAt(0).toUpperCase()}${tone.slice(1)}` as `background${Capitalize<MusicTone>}`;
  return {
    surface: a.tokens.color.backgroundSurface,
    wash: a.tokens.color[name],
  };
}

export function sourceLabel(source: string): string {
  const [kind, id] = source.split(':');
  if (kind === 'album' && id) {
    return albumById(id).title;
  }
  if (kind === 'playlist' && id) {
    return playlistById(id).title;
  }
  return STRINGS.sourceSongs;
}

function Artwork({side}: {side: number}): React.JSX.Element {
  const s = useMusicStyles();
  const motion = useMotion();
  const {album, track} = useCurrentTrack();
  const isPlaying = usePlayer(state => state.isPlaying);
  const [scale] = useState(
    () => new Animated.Value(isPlaying ? 1 : PAUSED_ART_SCALE),
  );
  useEffect(() => {
    Animated.timing(scale, {
      toValue: isPlaying ? 1 : PAUSED_ART_SCALE,
      duration: motion.duration,
      easing: motion.easing,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }, [isPlaying, scale, motion.duration, motion.easing]);
  return (
    <View style={[s.npArtFrame, {height: side}]}>
      <Animated.View
        testID="music-np-artwork"
        style={[s.npArtShadow, {width: side, transform: [{scale}]}]}>
        <PlaceholderArt
          seed={artSeed(album.artSeed)}
          tone={album.tone}
          ratio={1}
          radius="container"
          alt={formatMessage(STRINGS.artworkLabel, {
            title: track.title,
          })}
        />
      </Animated.View>
    </View>
  );
}

function Lyrics({height}: {height: number}): React.JSX.Element {
  const s = useMusicStyles();
  const {track} = useCurrentTrack();
  const position = usePlayer(state => state.positionMs);
  const lines = CATALOG.lyrics[track.id];
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef<number[]>([]);
  const current = lines
    ? lines.reduce((found, line, i) => (line.atMs <= position ? i : found), -1)
    : -1;
  useEffect(() => {
    const y = offsets.current[current];
    if (y !== undefined) {
      scroller.current?.scrollTo({
        y: Math.max(0, y - height / 3),
        animated: true,
      });
    }
  }, [current, height]);
  if (!lines) {
    return (
      <View style={[s.lyricsEmpty, {height}]} testID="music-np-lyrics">
        <EmptyState
          title={STRINGS.noLyricsTitle}
          description={STRINGS.noLyricsBody}
          isCompact
          headingLevel={2}
        />
      </View>
    );
  }
  return (
    <ScrollView
      ref={scroller}
      style={{height}}
      contentContainerStyle={s.lyrics}
      testID="music-np-lyrics"
      showsVerticalScrollIndicator={false}>
      {lines.map((line, i) => (
        <View
          key={line.atMs}
          onLayout={(event: LayoutChangeEvent) =>
            (offsets.current[i] = event.nativeEvent.layout.y)
          }>
          <Text
            type="display-3"
            weight="bold"
            color={i === current ? 'primary' : 'secondary'}
            id={i === current ? 'music-np-lyric-current' : undefined}>
            {line.text}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

function Scrubber(): React.JSX.Element {
  const s = useMusicStyles();
  const store = usePlayerStore();
  const {track} = useCurrentTrack();
  const position = usePlayer(state => state.positionMs);
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? position;
  const remaining = Math.max(0, track.durationMs - shown);
  return (
    <View>
      <Slider
        id="music-np-scrubber"
        label={STRINGS.seek}
        isLabelHidden
        valueDisplay="none"
        min={0}
        max={track.durationMs}
        step={1000}
        value={shown}
        valueText={formatMessage(STRINGS.seekValue, {
          position: formatClock(shown),
          duration: formatClock(track.durationMs),
        })}
        onChange={value => setDragging(value)}
        onChangeEnd={value => {
          store.seek(value);
          setDragging(null);
        }}
      />
      <View
        style={s.npTimes}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Text
          type="supporting"
          color="secondary"
          hasTabularNumbers
          id="music-np-elapsed">
          {formatClock(shown)}
        </Text>
        <Text
          type="supporting"
          color="secondary"
          hasTabularNumbers
          id="music-np-remaining">
          {formatMessage(STRINGS.remainingShort, {
            time: formatClock(remaining),
          })}
        </Text>
      </View>
    </View>
  );
}

function Volume(): React.JSX.Element {
  const a = useAstryx();
  const s = useMusicStyles();
  const store = usePlayerStore();
  const volume = usePlayer(state => state.volume);
  const glyph = mediaGlyphSide(a, 'sm');
  return (
    <View style={s.npVolume}>
      <MediaGlyph
        name="speakerLow"
        size={glyph}
        color={a.tokens.color.iconSecondary}
      />
      <View style={s.npVolumeSlider}>
        <Slider
          id="music-np-volume"
          label={STRINGS.volume}
          isLabelHidden
          valueDisplay="none"
          min={0}
          max={100}
          step={1}
          value={Math.round(volume * 100)}
          onChange={value => store.setVolume(value / 100)}
        />
      </View>
      <MediaGlyph
        name="speakerHigh"
        size={glyph}
        color={a.tokens.color.iconSecondary}
      />
    </View>
  );
}

export interface NowPlayingProps {
  /** Opens the queue (the root stack's form sheet). */
  onOpenQueue: () => void;
  /** Shows an album in the current tab (closing Now Playing first). */
  onGoToAlbum: (albumId: string) => void;
  /** Shows an artist's albums in the current tab. */
  onGoToArtist: (artistId: string, name: string) => void;
  /** The control that opened it (the mini player's track area): screen-reader focus returns there on close (R45). */
  returnFocusTo?: React.RefObject<React.ComponentRef<typeof View> | null>;
}

/** Moves screen-reader focus to a view (React Native's `sendAccessibilityEvent(node, 'focus')`). */
function focusView(
  node: React.ComponentRef<typeof View> | null | undefined,
): void {
  if (node) {
    AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
  }
}

/**
 * R45: focus to `titleRef` each time the panel opens; back to `returnFocusTo` each time it closes, unless the closing
 * action navigates (`navigating` set by the caller just before it closes).
 */
function useNowPlayingFocus(
  isOpen: boolean,
  titleRef: React.RefObject<React.ComponentRef<typeof View> | null>,
  returnFocusTo: NowPlayingProps['returnFocusTo'],
): React.RefObject<boolean> {
  const navigating = useRef(false);
  const wasOpen = useRef(isOpen);
  useEffect(() => {
    const opened = isOpen && !wasOpen.current;
    const closed = !isOpen && wasOpen.current;
    wasOpen.current = isOpen;
    if (opened) {
      navigating.current = false;
    }
    if (!opened && !closed) {
      return undefined;
    }
    if (closed && navigating.current) {
      navigating.current = false;
      return undefined;
    }
    // After the commit that mounted (or un-hid) the target.
    const timer = setTimeout(
      () => focusView(opened ? titleRef.current : returnFocusTo?.current),
      0,
    );
    return () => clearTimeout(timer);
  }, [isOpen, titleRef, returnFocusTo]);
  return navigating;
}

export function NowPlaying({
  onOpenQueue,
  onGoToAlbum,
  onGoToArtist,
  returnFocusTo,
}: NowPlayingProps): React.JSX.Element | null {
  const a = useAstryx();
  const s = useMusicStyles();
  const store = usePlayerStore();
  const expansion = useExpansion();
  const insets = useSafeAreaInsets();
  const {width, height} = useWindowDimensions();
  const {track, album, artist} = useCurrentTrack();
  const isPlaying = usePlayer(state => state.isPlaying);
  const source = usePlayer(state => state.source);
  const inLibrary = usePlayer(state => state.libraryAlbums.includes(album.id));
  const output = usePlayer(state => state.output);
  const [showLyrics, setShowLyrics] = useState(false);
  const [outputOpen, setOutputOpen] = useState(false);
  const palette = toneWash(a, album.tone);
  const titleRef = useRef<React.ComponentRef<typeof View>>(null);
  const navigating = useNowPlayingFocus(
    expansion.isOpen,
    titleRef,
    returnFocusTo,
  );
  const side = Math.round(
    Math.min(width - a.tokens.space.s6 * 2, height * 0.42),
  );

  const menu: DropdownMenuOption[] = [
    inLibrary
      ? {
          label: STRINGS.removeFromLibrary,
          variant: 'destructive',
          onClick: () => store.toggleAlbumInLibrary(album.id),
        }
      : {
          label: STRINGS.addToLibrary,
          onClick: () => store.toggleAlbumInLibrary(album.id),
        },
    {type: 'divider'},
    {
      label: album.title,
      description: STRINGS.albums,
      onClick: () => {
        navigating.current = true;
        onGoToAlbum(album.id);
      },
    },
    {
      label: artist.name,
      description: STRINGS.artistKind,
      onClick: () => {
        navigating.current = true;
        onGoToArtist(artist.id, artist.name);
      },
    },
  ];

  return (
    <ExpandingPanel background={palette.surface} testID="music-now-playing">
      <View style={[s.npWash, {backgroundColor: palette.wash}]} />
      <ScrollView
        bounces={false}
        contentContainerStyle={[
          s.npContent,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom + a.tokens.space.s4,
          },
        ]}
        showsVerticalScrollIndicator={false}>
        <Pressable
          testID="music-np-grabber"
          accessibilityRole="button"
          accessibilityLabel={STRINGS.grabber}
          onPress={expansion.close}
          hitSlop={a.tokens.space.s2}
          style={s.grabberHit}>
          <View style={s.grabber} />
        </Pressable>
        {showLyrics ? <Lyrics height={side} /> : <Artwork side={side} />}
        <View style={s.npTitleRow}>
          <View
            ref={titleRef}
            testID="music-np-title"
            style={s.npTitleWords}
            accessible
            accessibilityLabel={`${track.title}, ${artist.name}, ${formatMessage(
              STRINGS.playingFrom,
              {
                source: sourceLabel(source),
              },
            )}`}>
            <Heading level={1} type="display-3" maxLines={2}>
              {track.title}
            </Heading>
            <Text type="large" color="secondary" maxLines={1}>
              {artist.name}
            </Text>
          </View>
          <MoreMenu items={menu} label={STRINGS.trackActions} variant="ghost" />
        </View>
        <Scrubber />
        <View style={s.npTransport}>
          <IconButton
            icon="previous"
            label={STRINGS.previous}
            variant="ghost"
            size="xl"
            onClick={() => store.previous()}
            id="music-np-previous"
          />
          <IconButton
            icon={isPlaying ? 'pause' : 'play'}
            label={isPlaying ? STRINGS.pause : STRINGS.play}
            variant="ghost"
            size="xl"
            onClick={() => store.togglePlay()}
            id="music-np-play"
          />
          <IconButton
            icon="next"
            label={STRINGS.next}
            variant="ghost"
            size="xl"
            onClick={() => store.next()}
            id="music-np-next"
          />
        </View>
        <Volume />
        <View style={s.npTools}>
          <MediaButton
            glyph="lyrics"
            label={STRINGS.lyrics}
            isSelected={showLyrics}
            onPress={() => setShowLyrics(on => !on)}
            testID="music-np-lyrics-toggle"
          />
          <MediaButton
            glyph="output"
            label={STRINGS.output}
            hint={OUTPUT_LABELS[output]}
            onPress={() => setOutputOpen(true)}
            testID="music-np-output"
          />
          <MediaButton
            glyph="queue"
            label={STRINGS.queue}
            onPress={onOpenQueue}
            testID="music-np-queue"
          />
        </View>
      </ScrollView>
      <BottomSheet
        isOpen={outputOpen}
        onOpenChange={setOutputOpen}
        label={STRINGS.outputTitle}
        height="hug"
        padding={4}>
        <RadioList
          label={STRINGS.outputTitle}
          value={output}
          onChange={value => {
            store.setOutput(value as OutputId);
            setOutputOpen(false);
          }}>
          {OUTPUT_IDS.map(id => (
            <RadioListItem key={id} value={id} label={OUTPUT_LABELS[id]} />
          ))}
        </RadioList>
      </BottomSheet>
    </ExpandingPanel>
  );
}
