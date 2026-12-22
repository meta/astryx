// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The attachment picker: the library BottomSheet (modal, `hug` height, a taller snap point) from the composer's "+",
 * with a pinned header (the sheet's `header`: "Photos" and Cancel, a non-gesture way out, R19) above a grid of recent
 * "photos" (the library PlaceholderArt). A tap selects or deselects a photo (a check on the accent disc, read as
 * selected); "Add N" puts them in the composer's drawer. iOS Messages' apps row is not built.
 */
import React from 'react';
import {useWindowDimensions, View} from 'react-native';
import {
  BottomSheet,
  Button,
  Icon,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {SurroundingText} from '@astryxdesign/react-native';
import {Pressable, usePressFeedback} from '@astryxdesign/react-native';
import {RECENT_PHOTO_SEEDS} from '../data';
import {STRINGS} from '../strings';
import {useChatStyles} from '../styles';

const COLUMNS = 3;

export function AttachmentSheet({
  isOpen,
  onOpenChange,
  onAdd,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (seeds: number[]) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useChatStyles();
  const {width} = useWindowDimensions();
  const feedback = usePressFeedback(a.tokens.radius.inner);
  const [selected, setSelected] = React.useState<number[]>([]);
  React.useEffect(() => {
    if (!isOpen) {
      setSelected([]);
    }
  }, [isOpen]);
  const pad = a.tokens.space.s4;
  const gap = a.tokens.space.s1;
  const cell = Math.floor((width - pad * 2 - gap * (COLUMNS - 1)) / COLUMNS);
  const toggle = (seed: number) =>
    setSelected(current =>
      current.includes(seed)
        ? current.filter(item => item !== seed)
        : [...current, seed],
    );
  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      label={STRINGS.attachmentSheet}
      height="hug"
      snapPoints={[0.5]}
      id="messages-attachment-sheet"
      header={
        <View style={s.sheetHeader}>
          <Text type="label" weight="semibold">
            {STRINGS.photos}
          </Text>
          <Button
            id="messages-attachment-cancel"
            label={STRINGS.cancel}
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          />
        </View>
      }>
      <View style={s.sheetBody}>
        <View style={s.photoGrid}>
          {RECENT_PHOTO_SEEDS.map((seed, index) => {
            const isSelected = selected.includes(seed);
            return (
              <Pressable
                key={seed}
                testID={`messages-photo-${index}`}
                accessibilityRole="button"
                accessibilityLabel={formatMessage(STRINGS.photoTile, {
                  index: String(index + 1),
                })}
                accessibilityState={{selected: isSelected}}
                onPress={() => toggle(seed)}
                android_ripple={feedback.androidRipple}
                style={[
                  s.photoCell,
                  {width: cell},
                  isSelected && s.photoSelected,
                ]}>
                {state => (
                  <>
                    <PlaceholderArt seed={`messages-${seed}`} ratio={1} />
                    {isSelected ? (
                      <View style={s.photoCheck}>
                        <SurroundingText color={a.tokens.color.onAccent}>
                          <Icon icon="check" size="xsm" color="inherit" />
                        </SurroundingText>
                      </View>
                    ) : null}
                    {feedback.overlay(state)}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
        <Button
          id="messages-add-photos"
          label={
            selected.length
              ? formatMessage(STRINGS.addPhotos, {
                  count: String(selected.length),
                })
              : STRINGS.addPhotosNone
          }
          variant="primary"
          width="fill"
          isDisabled={selected.length === 0}
          onClick={() => {
            onAdd(selected);
            onOpenChange(false);
          }}
        />
      </View>
    </BottomSheet>
  );
}
