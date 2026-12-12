// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Card/Card.doc.mjs) with this library's additions (./Card.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   width (CSS length)
//   height (CSS length)
//   maxWidth (CSS length)
//   minHeight (CSS length)
// diverges from upstream:
//   variant (for a checkout card on the page's body colour inside a surface section: core's variants name the card, muted and palette fills; the web reaches the page's other backgrounds with a CSS variable, so the variant also takes the background roles body and surface (backgroundBody, backgroundSurface; bordered like default))
// library values added after core’s:
//   variant (body, surface)
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Card core contract: shared by iOS and Android. */
export interface CardCoreProps extends AstryxSharedBaseProps {
  /** Content to render inside the card. */
  children?: React.ReactNode;
  /** Internal padding using the spacing scale. Omit it and the card takes the theme's card padding rather than a step, so passing a step is a decision to override the theme, not a way to restate the default. */
  padding?: 0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10;
  /** Background color variant. `default` uses the standard card background. `transparent` drops the background entirely. `muted` uses the muted background for de-emphasised cards. The non-semantic variants use the corresponding `--color-background-<name>` token. */
  variant?:
    | 'default'
    | 'transparent'
    | 'muted'
    | 'blue'
    | 'cyan'
    | 'gray'
    | 'green'
    | 'orange'
    | 'pink'
    | 'purple'
    | 'red'
    | 'teal'
    | 'yellow'
    | 'body'
    | 'surface';
  /** Resting shadow depth. `none` is flat; `low`/`med`/`high` map to the shadow token scale. Raise a card only when it needs to float above surrounding content. */
  elevation?: 'none' | 'low' | 'med' | 'high';
}

export const CARD_CONTRACT: ContractData = {
  name: 'Card',
  baseTarget: 'container',
  core: {
    children: {kind: 'content', required: false},
    padding: {
      kind: 'numberEnum',
      required: false,
      values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10],
    },
    variant: {
      kind: 'enum',
      required: false,
      values: [
        'default',
        'transparent',
        'muted',
        'blue',
        'cyan',
        'gray',
        'green',
        'orange',
        'pink',
        'purple',
        'red',
        'teal',
        'yellow',
        'body',
        'surface',
      ],
      default: 'default',
    },
    elevation: {
      kind: 'enum',
      required: false,
      values: ['none', 'low', 'med', 'high'],
      default: 'none',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['width', 'height', 'maxWidth', 'minHeight'],
  divergesFromUpstream: ['variant'],
  typeOverrides: [],
};
