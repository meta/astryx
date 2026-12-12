// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Timer/Timer.doc.mjs) with this library's additions (./Timer.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Timer core contract: shared by iOS and Android. */
export interface TimerCoreProps extends AstryxSharedBaseProps {
  /** Unix time in milliseconds when the measured operation began. Omit it to start from this Timer's mount. */
  startTime?: number;
  /** Standard duration representation. Elapsed uses compact units and drops seconds after one hour; clock uses m:ss or h:mm:ss. */
  format?: 'elapsed' | 'clock';
  /** Semantic text type. Uses the same typography behavior as Timestamp. */
  type?:
    | 'body'
    | 'large'
    | 'label'
    | 'supporting'
    | 'code'
    | 'display-1'
    | 'display-2'
    | 'display-3'
    | 'inherit';
  /** Explicit font size override. Overrides the size from type. */
  size?:
    | '4xs'
    | '3xs'
    | '2xs'
    | 'xsm'
    | 'sm'
    | 'base'
    | 'lg'
    | 'xl'
    | '2xl'
    | '3xl'
    | '4xl';
  /** Text color. */
  color?:
    'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit';
  /** Font weight override. */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
}

export const TIMER_CONTRACT: ContractData = {
  name: 'Timer',
  baseTarget: 'root',
  core: {
    startTime: {kind: 'number', required: false},
    format: {
      kind: 'enum',
      required: false,
      values: ['elapsed', 'clock'],
      default: 'elapsed',
    },
    type: {
      kind: 'enum',
      required: false,
      values: [
        'body',
        'large',
        'label',
        'supporting',
        'code',
        'display-1',
        'display-2',
        'display-3',
        'inherit',
      ],
      default: 'supporting',
    },
    size: {
      kind: 'enum',
      required: false,
      values: [
        '4xs',
        '3xs',
        '2xs',
        'xsm',
        'sm',
        'base',
        'lg',
        'xl',
        '2xl',
        '3xl',
        '4xl',
      ],
    },
    color: {
      kind: 'enum',
      required: false,
      values: [
        'primary',
        'secondary',
        'disabled',
        'placeholder',
        'accent',
        'inherit',
      ],
      default: 'secondary',
    },
    weight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
    },
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['xstyle', 'className', 'style'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
