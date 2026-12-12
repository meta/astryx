// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Code/Code.doc.mjs) with this library's additions (./Code.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   ref (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Code core contract: shared by iOS and Android. */
export interface CodeCoreProps extends AstryxSharedBaseProps {
  /** The inline code content. */
  children: string;
  /** Text color. Use 'inherit' to take the surrounding text color. */
  color?: 'primary' | 'secondary' | 'inherit';
  /** Set to 'inherit' to take the surrounding font size and line height. Omit it to use the code type-scale size. */
  size?: 'inherit';
}

export const CODE_CONTRACT: ContractData = {
  name: 'Code',
  baseTarget: 'root',
  core: {
    children: {kind: 'string', required: true},
    color: {
      kind: 'enum',
      required: false,
      values: ['primary', 'secondary', 'inherit'],
      default: 'primary',
    },
    size: {kind: 'enum', required: false, values: ['inherit']},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['ref', 'xstyle', 'className', 'style', 'data-testid'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
