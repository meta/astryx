// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The two-column notes grid used by Home and the profiles: the masonry stand-in (`_standins/MasonryList`) with note
 * cards, an 8-point gutter and padding from the space tokens, an optional header that scrolls with the grid, and the
 * next page asked for two screens before the end.
 */
import React, {useCallback} from 'react';
import type {ScrollViewProps} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import type {Note} from '../data';
import {MasonryList} from '../_standins/MasonryList';
import {estimateCardHeight, NoteCard} from './NoteCard';

export interface NotesGridProps {
  notes: readonly Note[];
  header?: React.ReactNode;
  footer?: React.ReactNode;
  onEndReached?: () => void;
  scrollProps?: ScrollViewProps;
  testID?: string;
}

const keyOf = (note: Note) => note.id;
/** The next page is asked for two screens before the end (a fling towards the end asks as far ahead as its lead). */
const END_THRESHOLD = 2;

export function NotesGrid({
  notes,
  header,
  footer,
  onEndReached,
  scrollProps,
  testID,
}: NotesGridProps): React.JSX.Element {
  const a = useAstryx();
  const estimate = useCallback(
    (note: Note, width: number) => estimateCardHeight(a, note, width),
    [a],
  );
  const renderItem = useCallback(
    ({item, width}: {item: Note; width: number}) => (
      <NoteCard note={item} width={width} />
    ),
    [],
  );
  return (
    <MasonryList
      data={notes}
      keyExtractor={keyOf}
      estimateHeight={estimate}
      renderItem={renderItem}
      gap={a.tokens.space.s2}
      padding={a.tokens.space.s2}
      header={header}
      footer={footer}
      endThreshold={END_THRESHOLD}
      {...(onEndReached ? {onEndReached} : null)}
      {...(scrollProps ? {scrollProps} : null)}
      {...(testID !== undefined ? {testID} : null)}
    />
  );
}
