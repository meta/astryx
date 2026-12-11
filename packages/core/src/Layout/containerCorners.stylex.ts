// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file containerCorners.stylex.ts
 * @input Uses @stylexjs/stylex
 * @output containerCornerStyles: the corner publication rounded padding
 *   publishers share, the corner reading of a host's radius, and the reset
 *   of the theme's corner variables on each host
 * @position Layout utility beside container(). Internal: the package does not
 *   export `containerCornerStyles`. The `--container-corner-*` variables it
 *   sets are in the shipped CSS, but no API documents them; only Table and
 *   List read them.
 */

import * as stylex from '@stylexjs/stylex';

/**
 * Corner publication for a rounded padding publisher (Card, Dialog). The host
 * sets `--_container-radius` to its own radius. The theme pipeline writes
 * each corner of a themed host radius to `--_container-radius-<corner>`.
 * `fromHostRadius` works out `--_container-corner-start-start`, `-start-end`,
 * `-end-start` and `-end-end`. A radius of different corners then reaches the
 * child as it is drawn. No host keeps corner variables of its own.
 *
 * A corner goes only to the host's first or last child when that child reads
 * corners (it carries `data-container-corner`). A reader deeper inside could
 * take a corner it does not reach, so then no corner goes out.
 */
export const containerCornerStyles = stylex.create({
  /**
   * The host root. The theme's corner variables inherit, so each host clears
   * them. A nested host that the theme does not style then hands out its own
   * radius. A theme rule on the host sets them again.
   */
  ownRadius: {
    '--_container-radius-top-left': 'initial',
    '--_container-radius-top-right': 'initial',
    '--_container-radius-bottom-right': 'initial',
    '--_container-radius-bottom-left': 'initial',
    '--_container-radius-start-start': 'initial',
    '--_container-radius-start-end': 'initial',
    '--_container-radius-end-start': 'initial',
    '--_container-radius-end-end': 'initial',
  },
  /**
   * Each corner of the host's radius, as a full-bleed child takes it. A
   * corner reads its logical variable, then the physical corner it is in
   * this direction, then the one radius. The shorthand clears the logical
   * corners, so a logical corner wins only when the theme writes it last.
   */
  fromHostRadius: {
    '--_container-corner-start-start': {
      default:
        'var(--_container-radius-start-start, var(--_container-radius-top-left, var(--_container-radius)))',
      ':dir(rtl)':
        'var(--_container-radius-start-start, var(--_container-radius-top-right, var(--_container-radius)))',
    },
    '--_container-corner-start-end': {
      default:
        'var(--_container-radius-start-end, var(--_container-radius-top-right, var(--_container-radius)))',
      ':dir(rtl)':
        'var(--_container-radius-start-end, var(--_container-radius-top-left, var(--_container-radius)))',
    },
    '--_container-corner-end-start': {
      default:
        'var(--_container-radius-end-start, var(--_container-radius-bottom-left, var(--_container-radius)))',
      ':dir(rtl)':
        'var(--_container-radius-end-start, var(--_container-radius-bottom-right, var(--_container-radius)))',
    },
    '--_container-corner-end-end': {
      default:
        'var(--_container-radius-end-end, var(--_container-radius-bottom-right, var(--_container-radius)))',
      ':dir(rtl)':
        'var(--_container-radius-end-end, var(--_container-radius-bottom-left, var(--_container-radius)))',
    },
  },
  publish: {
    '--container-corner-start-start': {
      default: '0px',
      ':has(> [data-container-corner]:first-child)': {
        default: 'var(--_container-corner-start-start, 0px)',
        ':has(> * [data-container-corner])': '0px',
      },
    },
    '--container-corner-start-end': {
      default: '0px',
      ':has(> [data-container-corner]:first-child)': {
        default: 'var(--_container-corner-start-end, 0px)',
        ':has(> * [data-container-corner])': '0px',
      },
    },
    '--container-corner-end-start': {
      default: '0px',
      ':has(> [data-container-corner]:last-child)': {
        default: 'var(--_container-corner-end-start, 0px)',
        ':has(> * [data-container-corner])': '0px',
      },
    },
    '--container-corner-end-end': {
      default: '0px',
      ':has(> [data-container-corner]:last-child)': {
        default: 'var(--_container-corner-end-end, 0px)',
        ':has(> * [data-container-corner])': '0px',
      },
    },
  },
});
