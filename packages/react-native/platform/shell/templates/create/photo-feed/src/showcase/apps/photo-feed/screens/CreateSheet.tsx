// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Create (`Create`, a full-height native `formSheet`): pick photos, then write a caption and share.
 * Step 1: Cancel / "New post" / Next across the top, the photo picked last large (the newest while nothing is picked),
 * then the Recents grid. The pick starts empty; tapping cells picks several in order: each picked cell shows its place
 * in the order, and a count badge beside Recents shows how many. Next waits for at least one pick. Step 2:
 * Back / "New post" / Share, the first photo small beside a caption field (the library's TextArea). Share adds the post
 * (one page per photo) to the top of Home and to your profile grid, closes the sheet, goes Home and confirms with a toast.
 *
 * Recents are the person's newest photos (the photos entry's `AstryxPhotoLibrary.listAssets`, 60 a page, images only,
 * each cell a native `PhotoThumbnail`) with `full` or `limited` access, and generated art otherwise. The large photo is a
 * screen-sized export (`exportAssets`), let go when the pick changes or the sheet closes (a shared post holds its own
 * copies). Access is asked only from the Use your photos button; with limited access, Manage opens the system's picker
 * of which photos the app sees; denied with no prompt left, Allow in Settings opens Settings. There is
 * no system photo picker sheet here (no multi-select picker in the platform layer yet): the multi-select is this
 * screen's own.
 *
 * Leaving with work in progress (on the caption step, or with a caption typed) — Cancel, a swipe down, Android back —
 * asks first (rulebook R16, R21) with the library AlertDialog (Discard, destructive; Keep editing as its Cancel): iOS the
 * system action sheet, Android Material's dialog (one choice). React Navigation's `usePreventRemove` holds the sheet
 * (`preventNativeDismiss` on iOS). Create is a native `formSheet` route, not a library BottomSheet, so the BottomSheet's
 * `onDismissAttempt` (gap wave 2) does not apply here; a form-sheet route still needs `usePreventRemove` (gap ledger).
 *
 * Reading order (rulebook R45): the title comes first, then Cancel/Back, then Next/Share; the title is drawn centred
 * over the bar. The caption step dismisses the keyboard on drag (R36).
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  FlatList,
  Image,
  Text as RNText,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {
  AlertDialog,
  Button,
  Heading,
  Text,
  TextArea,
  useAnnounceOnChange,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import type {PhotoAsset} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {PhotoThumbnail} from '@astryxdesign/react-native/photos';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native/theme';
import {useNotify} from '../chrome';
import {RATIO_SQUARE} from '../data';
import type {Art} from '../data';
import {usePhotoStore} from '../store';
import {STRINGS} from '../strings';
import {gridGutter} from '../tokens';
import {cellSide} from '../components/PhotoGrid';
import {Glyph} from '../_standins/Glyph';
import {PressableArea} from '../_standins/PressableArea';
import {
  exportMany,
  needsSettings,
  releaseAll,
  screenPixels,
  useDevicePhotos,
  useExportedPhoto,
} from '../../../shared/devicePhotos';
import {StackActions, useNavigation, usePreventRemove} from '../../../../nav';

/** The generated "camera roll": 24 recent seeds (the Recents without photo access). */
export const RECENT_SEEDS: readonly number[] = Array.from(
  {length: 24},
  (_, index) => 31000 + index * 37,
);
/** One page of the person's Recents. */
export const RECENTS_PAGE_SIZE = 60;
const COLUMNS = 3;

/** A Recents cell: generated art or one of the person's photos. */
export type RecentItem =
  | {readonly key: string; readonly seed: number}
  | {readonly key: string; readonly asset: PhotoAsset};

export function recentItems(
  assets: readonly PhotoAsset[] | null,
): RecentItem[] {
  if (assets && assets.length > 0) {
    return assets.map(asset => ({key: asset.id, asset}));
  }
  return RECENT_SEEDS.map(seed => ({key: `seed-${seed}`, seed}));
}

/** The picks after tapping `key`: added at the end when not picked, taken out (the rest keep their order) when it was. */
export function togglePick(picks: readonly string[], key: string): string[] {
  return picks.includes(key)
    ? picks.filter(item => item !== key)
    : [...picks, key];
}

/** The large photo: the photo picked last, or the newest one while nothing is picked (the pick itself starts empty). */
export function previewKey(
  picks: readonly string[],
  items: readonly RecentItem[],
): string | undefined {
  return picks[picks.length - 1] ?? items[0]?.key;
}

/** The picks that still exist after the Recents changed (a library change), in their order. */
export function keepPicks(
  picks: readonly string[],
  items: readonly RecentItem[],
): string[] {
  const present = new Set(items.map(item => item.key));
  return picks.filter(key => present.has(key));
}

const useCreateStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundSurface},
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.s2,
      paddingTop: space.s4,
      paddingBottom: space.s2,
      gap: space.s2,
    },
    title: {
      position: 'absolute',
      start: 0,
      end: 0,
      top: space.s4,
      bottom: space.s2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recents: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingStart: space.s4,
      paddingEnd: space.s2,
      minHeight: space.s12,
    },
    recentsEnd: {flex: 1, flexDirection: 'row', justifyContent: 'flex-end'},
    row: {gap: gridGutter(a), marginBottom: gridGutter(a)},
    cell: {overflow: 'hidden', backgroundColor: color.skeleton},
    // A picked cell: the picture dimmed a little and an accent circle with its place in the order (the photo pickers' mark).
    selected: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      backgroundColor: color.overlayPressed,
    },
    check: {
      position: 'absolute',
      top: space.s1_5,
      end: space.s1_5,
      borderRadius: a.tokens.radius.full,
      backgroundColor: color.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    order: {
      ...textStyle(a, 'supporting'),
      color: color.onAccent,
      textAlign: 'center',
    },
    count: {
      borderRadius: a.tokens.radius.full,
      backgroundColor: color.accent,
      paddingHorizontal: space.s2,
      justifyContent: 'center',
    },
    captionRow: {
      flexDirection: 'row',
      gap: space.s3,
      padding: space.s4,
      alignItems: 'flex-start',
    },
    thumb: {width: a.tokens.space.s12 * 2, aspectRatio: 1, overflow: 'hidden'},
    caption: {flex: 1},
  };
});

/** An item's picture filling a square box: the native thumbnail for a photo, PlaceholderArt for a seed. */
function ItemArt({
  item,
  side,
}: {
  item: RecentItem;
  side: number;
}): React.JSX.Element {
  if ('asset' in item) {
    return (
      <PhotoThumbnail
        assetId={item.asset.id}
        style={{width: side, height: side}}
      />
    );
  }
  return <PlaceholderArt seed={String(item.seed)} ratio={1} />;
}

/** The large photo: a photo's screen-sized export over its thumbnail (the export is removed when the pick changes or the sheet closes). */
/**
 * The large photo's height: square, but never more than half of the space the sheet gives its content, so the Recents
 * grid shows on open at any sheet height (Android opens the sheet at its medium height).
 */
export function previewHeight(width: number, availableHeight: number): number {
  return Math.min(width, Math.round(availableHeight * 0.5));
}

function LargePreview({
  item,
  side,
  availableHeight,
}: {
  item: RecentItem | undefined;
  side: number;
  availableHeight: number;
}): React.JSX.Element {
  const {photoLibrary} = usePhotoStore();
  const uri = useExportedPhoto(
    item && 'asset' in item ? item.asset.id : null,
    photoLibrary,
  );
  return (
    <View
      style={{
        width: side,
        height: previewHeight(side, availableHeight),
        overflow: 'hidden',
        justifyContent: 'center',
      }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={STRINGS.createPreview}
      testID="photo-create-preview">
      {item ? <ItemArt item={item} side={side} /> : null}
      {uri !== null ? (
        <Image
          source={{uri}}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          testID="photo-create-preview-full"
        />
      ) : null}
    </View>
  );
}

interface CellProps {
  item: RecentItem;
  index: number;
  side: number;
  order: number;
  count: number;
  onPress: (key: string) => void;
}

const RecentCell = React.memo(function RecentCellView({
  item,
  index,
  side,
  order,
  count,
  onPress,
}: CellProps): React.JSX.Element {
  const a = useAstryx();
  const s = useCreateStyles();
  const isPicked = order > 0;
  const badge = a.scaled(a.tokens.space.s5);
  const label = formatMessage(STRINGS.createSelect, {index: index + 1});
  return (
    <PressableArea
      radius={a.tokens.radius.none}
      style={[s.cell, {width: side, height: side}]}
      onPress={() => onPress(item.key)}
      accessibilityState={{selected: isPicked}}
      accessibilityLabel={
        isPicked
          ? `${label}, ${formatMessage(STRINGS.createOrder, {order, count})}`
          : label
      }
      accessibilityHint={STRINGS.createCellHint}
      testID={`photo-create-cell-${index}`}>
      <ItemArt item={item} side={side} />
      {isPicked ? (
        <>
          <View style={s.selected} pointerEvents="none" />
          <View
            style={[s.check, {minWidth: badge, height: badge}]}
            pointerEvents="none">
            {count > 1 ? (
              <RNText style={s.order} allowFontScaling={false}>
                {String(order)}
              </RNText>
            ) : (
              <Glyph
                icon="check"
                size={a.scaled(a.tokens.space.s3)}
                color={a.tokens.color.onAccent}
              />
            )}
          </View>
        </>
      ) : null}
    </PressableArea>
  );
});

export function CreateSheet(): React.JSX.Element {
  const a = useAstryx();
  const s = useCreateStyles();
  const navigation = useNavigation();
  const notify = useNotify();
  const {dispatch, photoLibrary} = usePhotoStore();
  const {width, height: windowHeight} = useWindowDimensions();
  // The space below the bar the sheet gives the Recents list (the window's until it reports its frame).
  const [listHeight, setListHeight] = useState(() =>
    Math.round(windowHeight * 0.85),
  );
  const device = useDevicePhotos(
    {pageSize: RECENTS_PAGE_SIZE, mediaTypes: ['image']},
    photoLibrary,
  );
  const items = useMemo(
    () => recentItems(device.source === 'device' ? device.assets : null),
    [device.source, device.assets],
  );
  // Nothing is picked until the person taps: the large photo shows the newest meanwhile, and Next waits for a pick.
  const [picks, setPicks] = useState<readonly string[]>([]);
  const [step, setStep] = useState<'pick' | 'caption'>('pick');
  const [caption, setCaption] = useState('');
  const [isSharing, setSharing] = useState(false);
  const side = cellSide(width, gridGutter(a));
  const byKey = useMemo(
    () => new Map(items.map(item => [item.key, item])),
    [items],
  );

  // A source switch (access given, or lost) clears the pick; a library change keeps the picks that still exist.
  const sourceKey = items[0]!.key.startsWith('seed-') ? 'demo' : 'device';
  useEffect(() => {
    setPicks(current => keepPicks(current, items));
  }, [items]);
  useEffect(() => {
    setPicks([]);
  }, [sourceKey]);

  const order = useMemo(
    () => new Map(picks.map((key, index) => [key, index + 1])),
    [picks],
  );
  const shown = byKey.get(previewKey(picks, items) ?? '');
  const first = byKey.get(picks[0] ?? '');
  const onPressCell = useCallback(
    (key: string) => setPicks(current => togglePick(current, key)),
    [],
  );
  // The count badge's change is spoken (the cells carry their own order).
  useAnnounceOnChange(
    picks.length > 0
      ? formatMessage(STRINGS.createCount, {count: picks.length})
      : undefined,
  );
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const [isShared, setShared] = useState(false);
  const isDirty =
    !isShared && (step === 'caption' || caption.trim().length > 0);
  // The held leave (Cancel, a swipe down, Android back) waits here while the discard question is open.
  const [pendingDiscard, setPendingDiscard] = useState<(() => void) | null>(
    null,
  );
  const confirmDiscard = useCallback(
    (discard: () => void) => setPendingDiscard(() => discard),
    [],
  );
  usePreventRemove(isDirty, ({data}) =>
    confirmDiscard(() => navigation.dispatch(data.action)),
  );

  const share = async () => {
    if (isSharing) {
      return;
    }
    const picked = picks
      .map(key => byKey.get(key))
      .filter((item): item is RecentItem => item !== undefined);
    const assetIds = picked.flatMap(item =>
      'asset' in item ? [item.asset.id] : [],
    );
    setSharing(true);
    const files = await exportMany(
      photoLibrary.api,
      photoLibrary.files,
      assetIds,
      screenPixels(),
    );
    if (!mounted.current) {
      // The sheet closed while the copies were written: nothing will show them.
      releaseAll(
        photoLibrary.files,
        files.map(file => file.name),
      );
      return;
    }
    const fileOf = new Map(files.map(file => [file.id, file]));
    const media: Art[] = picked.flatMap((item, index): Art[] => {
      if (!('asset' in item)) {
        return [{seed: item.seed, ratio: RATIO_SQUARE}];
      }
      const file = fileOf.get(item.asset.id);
      return file
        ? [
            {
              seed: index,
              ratio: RATIO_SQUARE,
              file: file.file,
              fileName: file.name,
            },
          ]
        : [];
    });
    setSharing(false);
    if (media.length < picked.length) {
      // Some photos could not be written: say so and stay on the caption step (the copies written are let go).
      releaseAll(
        photoLibrary.files,
        files.map(file => file.name),
      );
      notify(STRINGS.createShareFailed);
      return;
    }
    dispatch({type: 'share', media, caption});
    setShared(true);
  };
  // Once the sheet is no longer held: back to the tabs (closing it) on Home, where the new post is first.
  useEffect(() => {
    if (!isShared) {
      return;
    }
    navigation.dispatch(
      StackActions.popTo('Tabs', {screen: 'HomeTab', params: {screen: 'Home'}}),
    );
    notify(STRINGS.createShared);
  }, [isShared, navigation, notify]);

  const showUsePhotos = device.source === 'demo' && device.access.canAsk;
  const showManage = device.access.canManage;
  const showSettings = device.source === 'demo' && needsSettings(device.access);
  const header = (
    <>
      <LargePreview item={shown} side={width} availableHeight={listHeight} />
      <View style={s.recents}>
        <Text type="label" weight="semibold">
          {STRINGS.createRecents}
        </Text>
        {picks.length > 0 ? (
          <View
            style={[
              s.count,
              {
                minWidth: a.scaled(a.tokens.space.s5),
                height: a.scaled(a.tokens.space.s5),
              },
            ]}
            accessible
            accessibilityLabel={formatMessage(STRINGS.createCount, {
              count: picks.length,
            })}
            testID="photo-create-count">
            <RNText style={s.order}>{String(picks.length)}</RNText>
          </View>
        ) : null}
        <View style={s.recentsEnd}>
          {showUsePhotos ? (
            <Button
              id="photo-create-use-photos"
              label={STRINGS.createUsePhotos}
              accessibilityHint={STRINGS.createUsePhotosHint}
              variant="ghost"
              size="sm"
              onClick={() => void device.ask()}
            />
          ) : null}
          {showSettings ? (
            <Button
              id="photo-create-settings"
              label={STRINGS.createSettings}
              accessibilityHint={STRINGS.createSettingsHint}
              variant="ghost"
              size="sm"
              onClick={device.openSettings}
            />
          ) : null}
          {showManage ? (
            <Button
              id="photo-create-manage"
              label={STRINGS.createManage}
              accessibilityHint={STRINGS.createManageHint}
              variant="ghost"
              size="sm"
              onClick={() => void device.manage()}
            />
          ) : null}
        </View>
      </View>
    </>
  );

  const renderItem = useCallback(
    ({item, index}: {item: RecentItem; index: number}) => (
      <RecentCell
        item={item}
        index={index}
        side={side}
        order={order.get(item.key) ?? 0}
        count={picks.length}
        onPress={onPressCell}
      />
    ),
    [side, order, picks.length, onPressCell],
  );

  return (
    <View style={s.root} testID="photo-create">
      <AlertDialog
        id="photo-create-discard"
        isOpen={pendingDiscard !== null}
        onOpenChange={isOpen => {
          if (!isOpen) {
            setPendingDiscard(null);
          }
        }}
        title={STRINGS.discardTitle}
        actions={[
          {
            label: STRINGS.discard,
            variant: 'destructive',
            onClick: () => pendingDiscard?.(),
          },
        ]}
        cancelLabel={STRINGS.keepEditing}
      />
      <View style={s.bar}>
        <View style={s.title} pointerEvents="none">
          <Heading level={4} accessibilityLevel={1}>
            {STRINGS.createTitle}
          </Heading>
        </View>
        {step === 'pick' ? (
          <Button
            label={STRINGS.createCancel}
            variant="ghost"
            onClick={() => navigation.goBack()}
            id="photo-create-cancel"
          />
        ) : (
          <Button
            label={STRINGS.createBack}
            variant="ghost"
            onClick={() => setStep('pick')}
            id="photo-create-back"
          />
        )}
        {step === 'pick' ? (
          <Button
            label={STRINGS.createNext}
            variant="primary"
            isDisabled={picks.length === 0}
            onClick={() => setStep('caption')}
            id="photo-create-next"
          />
        ) : (
          <Button
            label={STRINGS.createShare}
            variant="primary"
            isDisabled={isSharing}
            onClick={() => void share()}
            id="photo-create-share"
          />
        )}
      </View>
      {step === 'pick' ? (
        <FlatList
          nestedScrollEnabled
          data={items}
          keyExtractor={item => item.key}
          renderItem={renderItem}
          numColumns={COLUMNS}
          columnWrapperStyle={s.row}
          ListHeaderComponent={header}
          initialNumToRender={18}
          maxToRenderPerBatch={18}
          windowSize={7}
          removeClippedSubviews
          onEndReached={
            device.source === 'device' && device.hasMore
              ? device.loadMore
              : undefined
          }
          onEndReachedThreshold={1.5}
          onLayout={(event: LayoutChangeEvent) =>
            setListHeight(Math.round(event.nativeEvent.layout.height))
          }
          testID="photo-create-recents"
        />
      ) : (
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets>
          <View style={s.captionRow}>
            <View
              style={s.thumb}
              accessible
              accessibilityRole="image"
              accessibilityLabel={STRINGS.createPreview}>
              {first ? (
                <ItemArt item={first} side={a.tokens.space.s12 * 2} />
              ) : null}
            </View>
            <View style={s.caption}>
              <TextArea
                label={STRINGS.createCaption}
                placeholder={STRINGS.createCaptionPlaceholder}
                value={caption}
                onChange={setCaption}
                isLabelHidden
                id="photo-create-caption"
              />
            </View>
          </View>
        </ScrollView>
      )}
    </View>
  );
}
