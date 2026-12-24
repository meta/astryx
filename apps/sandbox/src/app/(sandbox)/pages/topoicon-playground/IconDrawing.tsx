// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file IconDrawing.tsx
 * @input An open icon library, an icon name and the settings
 * @output Exports `IconDrawing` (one icon at one size) and `LargeDrawing`
 *   (the big view, with the original drawing and the centrelines on request)
 * @position TopoIcon playground; draws what engine.ts builds
 */

import {memo} from 'react';
import * as stylex from '@stylexjs/stylex';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {
  AS_DRAWN,
  buildIcon,
  centrelines,
  type BuiltIcon,
  type IconLibrary,
  type Settings,
} from './engine';

const WIDE = '@media (min-width: 1100px)';

const styles = stylex.create({
  icon: {display: 'block', flexShrink: 0, overflow: 'visible'},
  large: {
    display: 'block',
    flexShrink: 0,
    boxSizing: 'border-box',
    width: {default: 'min(38vw, 180px)', [WIDE]: 'clamp(150px, 26vh, 240px)'},
    aspectRatio: '1',
    overflow: 'visible',
    padding: spacingVars['--spacing-3'],
    borderRadius: radiusVars['--radius-container'],
    backgroundColor: colorVars['--color-background-muted'],
  },
});

const SECOND_COLOR = dataVars['--color-data-categorical-blue'];
const OVERLAY_COLOR = dataVars['--color-data-categorical-orange'];
const JUNCTION_COLOR = dataVars['--color-data-categorical-pink'];

function IconPaths({icon, isPixel}: {icon: BuiltIcon; isPixel: boolean}) {
  return (
    <>
      {icon.wash !== '' && (
        // The thin stroke closes the hairline between the area and its border.
        <path
          d={icon.wash}
          fill={SECOND_COLOR}
          stroke={isPixel ? undefined : SECOND_COLOR}
          strokeWidth={0.3}
        />
      )}
      {icon.ink !== '' && <path d={icon.ink} fill="currentColor" />}
      {icon.accent !== '' && <path d={icon.accent} fill={SECOND_COLOR} />}
    </>
  );
}

/** One icon. `settings` must keep its identity while it does not change. */
export const IconDrawing = memo(function IconDrawing({
  library,
  name,
  settings,
  size,
}: {
  library: IconLibrary;
  name: string;
  settings: Settings;
  size: number;
}) {
  return (
    <svg
      {...stylex.props(styles.icon)}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fillRule="evenodd"
      shapeRendering={settings.isPixel ? 'crispEdges' : undefined}
      aria-hidden="true">
      <IconPaths
        icon={buildIcon(library, name, settings)}
        isPixel={settings.isPixel}
      />
    </svg>
  );
});

export function LargeDrawing({
  library,
  name,
  settings,
  hasOriginal,
  hasCentrelines,
}: {
  library: IconLibrary;
  name: string;
  settings: Settings;
  hasOriginal: boolean;
  hasCentrelines: boolean;
}) {
  const original = hasOriginal
    ? buildIcon(library, name, {
        ...AS_DRAWN,
        style: settings.style,
        fillFrom: settings.fillFrom,
      })
    : null;
  const lines = hasCentrelines ? centrelines(library, name) : null;
  return (
    <svg
      {...stylex.props(styles.large)}
      viewBox="0 0 24 24"
      fillRule="evenodd"
      shapeRendering={settings.isPixel ? 'crispEdges' : undefined}
      role="img"
      aria-label={name}>
      <IconPaths
        icon={buildIcon(library, name, settings)}
        isPixel={settings.isPixel}
      />
      {original && (
        <path
          d={original.ink + original.accent}
          fill="none"
          stroke={OVERLAY_COLOR}
          strokeWidth={0.25}
          strokeDasharray="0.6 0.4"
        />
      )}
      {lines && (
        <path
          d={lines.d}
          fill="none"
          stroke={OVERLAY_COLOR}
          strokeWidth={0.3}
        />
      )}
      {lines?.nodes.map(({at: [x, y], degree}) => (
        <circle
          key={`${x},${y}`}
          cx={x}
          cy={y}
          r={0.55}
          fill={degree > 2 ? JUNCTION_COLOR : OVERLAY_COLOR}
        />
      ))}
    </svg>
  );
}
