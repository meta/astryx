// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Resizable/internal/SplitSample.tsx
 * @input ResizeHandle props from an example, and the region options for its pane
 * @output Two panes with a ResizeHandle between them, the resized pane sized by useResizable
 * @position Example frame for ResizeHandle (B11); not exported. Panes are Sections (B05) so the sizes are visible.
 */
import React from 'react';
import {View} from 'react-native';
import {Section} from '../../Section/Section';
import {Text} from '../../Text/Text';
import {ResizeHandle, type ResizeHandleProps} from '../ResizeHandle';
import {useResizable, type UseResizableOptions} from '../useResizable';
import {useSplitSampleStyles} from './SplitSample.styles';

export function SplitSample({
  handle,
  region,
}: {
  handle: Partial<ResizeHandleProps>;
  region?: UseResizableOptions;
}): React.JSX.Element {
  const s = useSplitSampleStyles();
  const direction = handle.direction ?? 'horizontal';
  const sized = useResizable({
    defaultSize: 140,
    minSize: 60,
    maxSize: 260,
    direction,
    ...region,
  });
  const isReversed = handle.isReversed ?? false;
  const resized = (
    <View
      style={
        direction === 'horizontal' ? {width: sized.size} : {height: sized.size}
      }>
      <Section variant="muted" padding={2}>
        <Text>
          {sized.isCollapsed ? 'Collapsed' : `${Math.round(sized.size)} dp`}
        </Text>
      </Section>
    </View>
  );
  const rest = (
    <View style={s.rest}>
      <Section padding={2}>
        <Text>Content</Text>
      </Section>
    </View>
  );
  return (
    <View style={[s.frame, direction === 'horizontal' ? s.row : s.column]}>
      {isReversed ? rest : resized}
      <ResizeHandle {...handle} direction={direction} resizable={sized.props} />
      {isReversed ? resized : rest}
    </View>
  );
}
