// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Outline/Outline.doc.mjs) with this library's additions (./Outline.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   scrollContainerRef (a web element reference; a native Outline does not observe or scroll the content itself (see gaps))
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface OutlineItem {
  id: string;
  label: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
}

/** Outline core contract: shared by iOS and Android. */
export interface OutlineCoreProps extends AstryxSharedBaseProps {
  /** Ordered heading items. Each item has id, label, and level (1-6). The id should match the target heading element id. */
  items: ReadonlyArray<OutlineItem>;
  /** Currently active heading id. Providing this prop makes active state controlled and disables built-in scroll-spy. */
  activeId?: string;
  /** Called when the active item changes from built-in scroll-spy or from an outline link click. */
  onActiveIdChange?: (id: string) => void;
  /** Accessible label for the nav landmark. */
  label?: string;
  /** Density variant controlling item padding. 'compact' for dense UIs, 'default' for standard spacing. */
  density?: 'default' | 'compact';
  /** Called with the item id when navigation begins, before the scroll starts. Pair with onNavigateEnd to drive an arrival effect (flash, ring, pulse) on the target heading. */
  onNavigateStart?: (id: string) => void;
  /** Called with the item id once the navigation resolves - when the smooth scroll settles, or when reduced motion turns it into an instant jump. Fires exactly once per onNavigateStart, including when the user interrupts the scroll, so a "navigating" state can never leak. */
  onNavigateEnd?: (id: string) => void;
  /** Height in px of a fixed header overlaying the top of the scroll root. Shifts both the activation line and the scroll landing by the same amount, so a heading activates exactly where navigating to it puts it - below the header, not underneath it. Composes with each heading's own scroll-margin-top (the header, then the breathing room below it); it does not replace it. Leave at 0 when nothing overlays the content and let scroll-margin-top do the work. */
  offset?: number;
  /** Whether activating an item smooth-scrolls to it. Set to false to own the scrolling yourself (virtualized content, a router): the Outline still updates the active item, the hash, and the navigate callbacks, but performs no scroll. */
  hasScrollOnClick?: boolean;
}

export const OUTLINE_CONTRACT: ContractData = {
  name: 'Outline',
  baseTarget: 'root',
  core: {
    items: {kind: 'array', required: true},
    activeId: {kind: 'string', required: false},
    onActiveIdChange: {kind: 'fn', required: false},
    label: {kind: 'string', required: false, default: 'Table of contents'},
    density: {
      kind: 'enum',
      required: false,
      values: ['default', 'compact'],
      default: 'default',
    },
    onNavigateStart: {kind: 'fn', required: false},
    onNavigateEnd: {kind: 'fn', required: false},
    offset: {kind: 'number', required: false, default: 0},
    hasScrollOnClick: {kind: 'boolean', required: false, default: true},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['scrollContainerRef', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
