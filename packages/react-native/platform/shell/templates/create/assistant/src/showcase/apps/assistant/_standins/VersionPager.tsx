// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * HAND-BUILT STAND-IN (gap G2: no compact numeric pager). "‹ 2 / 3 ›" under a regenerated reply: two library
 * IconButtons (the press controller) around the position in words, the pair at either end disabled. The position is
 * spoken as "Version 2 of 3". Swap for `Pagination variant="compact"` (or PageDots' numeric form) when it exists.
 */
import React from 'react';
import {View} from 'react-native';
import {IconButton, Text} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {STRINGS} from '../strings';
import {useAssistantStyles} from '../styles';

export function VersionPager({
  index,
  count,
  onChange,
  isDisabled = false,
  id,
}: {
  index: number;
  count: number;
  onChange: (index: number) => void;
  isDisabled?: boolean;
  id: string;
}): React.JSX.Element {
  const s = useAssistantStyles();
  const words = formatMessage(STRINGS.versionOf, {
    index: String(index + 1),
    count: String(count),
  });
  return (
    <View style={s.pager} testID={id}>
      <IconButton
        id={`${id}-previous`}
        icon="chevronLeft"
        label={STRINGS.previousVersion}
        variant="ghost"
        size="sm"
        isDisabled={isDisabled || index === 0}
        onClick={() => onChange(index - 1)}
      />
      <View
        accessible
        accessibilityLabel={formatMessage(STRINGS.versionLabel, {
          index: String(index + 1),
          count: String(count),
        })}>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {words}
        </Text>
      </View>
      <IconButton
        id={`${id}-next`}
        icon="chevronRight"
        label={STRINGS.nextVersion}
        variant="ghost"
        size="sm"
        isDisabled={isDisabled || index === count - 1}
        onClick={() => onChange(index + 1)}
      />
    </View>
  );
}
