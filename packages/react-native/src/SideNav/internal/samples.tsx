// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SideNav/internal/samples.tsx
 * @input A sample's side nav or rows
 * @output Doc-site frames for the SideNav family's examples: a bounded panel the column fills, optionally beside a
 *   muted content pane (the screen the nav sits at the leading edge of)
 * @position Examples only (SideNav and its parts). Not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {useSideNavSampleStyles} from './samples.styles';

/**
 * A side-bar shaped panel: bordered, a fixed height so the list scrolls and the footer sits at the bottom (grown with the
 * text size). The panel sits at the stage's leading edge. `hasContent` (the collapsed rail) draws a muted content pane
 * across the rest of the width, so the rail reads as a side bar beside a page; beside the full 260 dp column a phone
 * stage leaves only a sliver, so the expanded nav goes without it.
 */
export function SidePanel({
  children,
  isTall = false,
  hasContent = false,
}: {
  children: React.ReactNode;
  isTall?: boolean;
  hasContent?: boolean;
}): React.JSX.Element {
  const s = useSideNavSampleStyles();
  return (
    <View style={[s.panel, isTall && s.tall, hasContent && s.withContent]}>
      {hasContent ? <View style={s.nav}>{children}</View> : children}
      {hasContent ? <View style={s.content} /> : null}
    </View>
  );
}
