// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useEffect, useState, type ComponentType} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Center} from '@astryxdesign/core/Center';
import {Text} from '@astryxdesign/core/Text';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {spacingVars} from '@astryxdesign/core/theme/tokens.stylex';
import {showcaseRegistry} from '../../generated/showcaseRegistry';
import {preventPreviewNavigation} from './previewNavigation';
import {useZeroSizeRecovery} from './zeroSizeRecovery';

// The hero card has no padding, so each inline edge of the stage holds a
// gutter. A showcase that can shrink stops at the gutters. A showcase that
// cannot shrink takes the gutters' space first. It stays centered, and the
// stage scrolls only when the showcase is wider than the card. The gutters'
// shrink factors add up to 1, so together they can give up all their space.
const styles = stylex.create({
  stage: {
    '::before': {
      content: '""',
      flexGrow: 0,
      flexShrink: 0.5,
      flexBasis: spacingVars['--spacing-4'],
      minWidth: 0,
    },
    '::after': {
      content: '""',
      flexGrow: 0,
      flexShrink: 0.5,
      flexBasis: spacingVars['--spacing-4'],
      minWidth: 0,
    },
  },
});

interface ShowcasePreviewProps {
  name: string;
}

export function ShowcasePreview({name}: ShowcasePreviewProps) {
  const [loaded, setLoaded] = useState<{
    name: string;
    Component: ComponentType;
  } | null>(null);
  const [error, setError] = useState(false);
  const isSmall = useMediaQuery('(max-width: 768px)');
  const Component = loaded?.Component ?? null;
  // A showcase with no width of its own gets the space between the gutters.
  // Only a result loaded for the current name can recover.
  const {frameRef, recovered} = useZeroSizeRecovery(
    loaded?.name === name ? loaded : null,
    isSmall,
  );

  useEffect(() => {
    const loader = showcaseRegistry[name];
    if (!loader) {
      setError(true);
      return;
    }
    loader()
      .then(mod => setLoaded({name, Component: mod.default}))
      .catch(() => setError(true));
  }, [name]);

  const previewNavigationProps =
    name === 'SideNav' ? {onClickCapture: preventPreviewNavigation} : {};

  const placeholderStyle = isSmall
    ? {minHeight: 160, width: '100%'}
    : {aspectRatio: '16 / 9', width: '100%'};

  if (error) {
    return (
      <Center style={placeholderStyle}>
        <Text type="supporting" color="secondary">
          Preview not available
        </Text>
      </Center>
    );
  }

  if (!Component) {
    return (
      <Center style={placeholderStyle}>
        <Spinner size="md" />
      </Center>
    );
  }

  if (isSmall) {
    return (
      <div
        ref={frameRef}
        {...stylex.props(styles.stage)}
        style={{
          width: '100%',
          overflow: 'auto',
          minHeight: 160,
          display: 'flex',
          alignItems: 'center',
          // `safe center` centers the preview when it fits but falls back to
          // start alignment when it overflows the frame, so a showcase wider
          // than the viewport isn't pushed into the unscrollable negative
          // gutter and clipped at its leading edge.
          justifyContent: 'safe center',
        }}
        {...previewNavigationProps}>
        <div
          style={{
            // `fit-content` would size the wrapper to the whole stage and
            // leave the gutters no space. The high shrink factor makes the
            // wrapper shrink before the gutters do.
            minWidth: 'min-content',
            flexShrink: 1000,
            width: recovered ? '100%' : undefined,
          }}>
          <Component />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={frameRef}
      {...stylex.props(styles.stage)}
      style={{
        width: '100%',
        aspectRatio: '16 / 9',
        overflow: 'auto',
        display: 'flex',
        alignItems: 'center',
        // See the small-viewport branch above: `safe center` keeps the leading
        // edge reachable when a preview overflows instead of clipping it.
        justifyContent: 'safe center',
      }}
      {...previewNavigationProps}>
      {name.startsWith('SideNav') ? (
        // A SideNav fills its container's height, as it does beside a page.
        // Directly in the stage it takes the stage's whole height and shows
        // its items at the top. A wrapper of content height lets the stage
        // center it, as it centers every other preview.
        <div style={recovered ? {width: '100%'} : undefined}>
          <Component />
        </div>
      ) : recovered ? (
        // A showcase with no width of its own takes the stage's width.
        <div style={{width: '100%'}}>
          <Component />
        </div>
      ) : (
        <Component />
      )}
    </div>
  );
}
