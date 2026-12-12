// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Citation/Citation.doc.mjs) with this library's additions (./Citation.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

export interface CitationSource {
  /** The source title: the label words and part of the accessible name. */
  title: string;
  /** The destination, opened through the app opener when accepted. */
  url?: string;
  /** A favicon or logo image URL shown before the label. */
  src?: string;
}

/** Citation core contract: shared by iOS and Android. */
export interface CitationCoreProps extends AstryxSharedBaseProps {
  /** The citation source object containing title, url, an optional image src, and an optional icon node. The url follows the shared navigation rule described on the Link `href` prop; rejected destinations leave the citation visible without navigation. Image src uses separate resource handling. */
  source: CitationSource;
  /** The display index for this citation. */
  number: number;
  /** Display style: a label chip showing the source title or a compact numbered badge. */
  variant?: 'label' | 'number';
}

export const CITATION_CONTRACT: ContractData = {
  name: 'Citation',
  baseTarget: 'root',
  core: {
    source: {kind: 'named', required: true},
    number: {kind: 'number', required: true},
    variant: {
      kind: 'enum',
      required: false,
      values: ['label', 'number'],
      default: 'label',
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
