// Copyright (c) Meta Platforms, Inc. and affiliates.

// Shared screen styles and small formatters for the Social feed (tokens only).
import {createStyles} from '@astryxdesign/react-native/styles';
import type {Listing} from './data';
import {STRINGS} from './strings';

export const useScreenStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    surface: {backgroundColor: color.backgroundSurface},
    center: {flexGrow: 1, justifyContent: 'center', padding: space.s4},
    section: {
      paddingHorizontal: space.s4,
      paddingTop: space.s5,
      paddingBottom: space.s2,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingStart: space.s4,
      paddingEnd: space.s2,
      paddingTop: space.s4,
      paddingBottom: space.s1,
    },
    padded: {paddingHorizontal: space.s4},
    /** The band between feed cards: the page colour showing through (the platforms' grouped feed). */
    // M4: a clearer band between cards (as a native feed), still the body fill.
    gap: {height: space.s3, backgroundColor: color.backgroundBody},
    chips: {paddingVertical: space.s2},
  };
});

const PRICE = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/** "$45", or "Free" for a zero price. */
export function formatPrice(price: number): string {
  return price === 0 ? STRINGS.free : PRICE.format(price);
}

export function conditionLabel(condition: Listing['condition']): string {
  switch (condition) {
    case 'new':
      return STRINGS.conditionNew;
    case 'likeNew':
      return STRINGS.conditionLikeNew;
    case 'good':
      return STRINGS.conditionGood;
    case 'fair':
      return STRINGS.conditionFair;
  }
}

/** A compact age for list rows whose description is plain words: "5m", "3h", "2d", "1w" (en-US, from the data's minutes). */
export function shortAgo(minutes: number): string {
  if (minutes < 1) {
    return STRINGS.justNow;
  }
  if (minutes < 60) {
    return `${minutes}m`;
  }
  if (minutes < 60 * 24) {
    return `${Math.floor(minutes / 60)}h`;
  }
  if (minutes < 60 * 24 * 7) {
    return `${Math.floor(minutes / (60 * 24))}d`;
  }
  return `${Math.floor(minutes / (60 * 24 * 7))}w`;
}
