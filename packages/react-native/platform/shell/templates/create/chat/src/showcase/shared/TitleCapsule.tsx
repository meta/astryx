// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * App code, not a library component: a stand-in for a navigation bar's capsule title (the library has no public one yet),
 * built from public library parts. A picture and one line of words; on iOS on chrome glass in a 36 pt capsule centred in
 * the bar's 44 pt target (Messages' contact capsule), on Android the same row without glass in a 48 dp target. With
 * `onPress` it is a button named by `accessibilityLabel` (else `label`), with `accessibilityHint`.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {GlassSurface, Pressable, Text} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

const IOS = Platform.OS === 'ios';

const useTitleCapsuleStyles = createStyles(a => {
  const {space} = a.tokens;
  const height = IOS ? 36 : 40;
  return {
    target: {
      minHeight: IOS ? 44 : 48,
      minWidth: IOS ? 44 : 48,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 1,
      maxWidth: '100%',
    },
    capsule: {
      height,
      borderRadius: height / 2,
      overflow: 'hidden',
      flexShrink: 1,
      maxWidth: '100%',
      justifyContent: 'center',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingStart: space.s1,
      paddingEnd: space.s3,
      flexShrink: 1,
      minWidth: 0,
    },
    words: {flexShrink: 1},
  };
});

export function TitleCapsule({
  id,
  label,
  leading,
  accessibilityLabel,
  accessibilityHint,
  onPress,
}: {
  id?: string;
  label: string;
  leading?: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onPress?: () => void;
}): React.JSX.Element {
  const s = useTitleCapsuleStyles();
  const row = (
    <View style={s.row}>
      {leading !== undefined ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          {leading}
        </View>
      ) : null}
      <View style={s.words}>
        <Text type="label" weight="semibold" maxLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
  const drawing = IOS ? (
    <GlassSurface
      isInteractive={onPress !== undefined}
      cornerRadius="capsule"
      style={s.capsule}>
      {row}
    </GlassSurface>
  ) : (
    <View style={s.capsule}>{row}</View>
  );
  if (onPress === undefined) {
    return (
      <View
        style={s.target}
        testID={id}
        accessible
        accessibilityRole="header"
        accessibilityLabel={accessibilityLabel ?? label}>
        {drawing}
      </View>
    );
  }
  return (
    <Pressable
      style={s.target}
      testID={id}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}>
      {drawing}
    </Pressable>
  );
}
