// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/ComplexSelector/ComplexSelector.doc.mjs) with this library's additions (./ComplexSelector.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   changeAction (callback returns a value; only void callbacks are portable today)
//   disabledMessage (new in core 0.7.17; not offered here yet)
//   width (CSS length)
//   renderTrigger (render function; it returns web UI)
//   handleRef (web element reference)
//   contentXstyle (web styling input)
//   onClick (callback argument: DOM event)
//   onKeyDown (callback argument: DOM event)
//   containerXstyle (web styling input)
//   containerClassName (web styling input)
//   containerStyle (web styling input)
//   controlXstyle (web styling input)
//   controlClassName (web styling input)
//   controlStyle (web styling input)
// diverges from upstream: none
// type overrides:
//   value (doc type replaced by `string`, DECISIONS A5)
//   onChange (doc type replaced by `(value: string) => void`, DECISIONS A5)
//   children (doc type replaced by `ReactNode`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the trigger.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** ComplexSelector core contract: shared by iOS and Android. */
export interface ComplexSelectorCoreProps extends AstryxSharedBaseProps {
  /** Label text for accessibility and the field label. */
  label: string;
  /** Current controlled value. */
  value: string;
  /** Called when custom content commits a new value. */
  onChange?: (value: string) => void;
  /** Custom dialog content. Receives positional value, onChange, close, and state helpers. */
  children: React.ReactNode;
  /** Label/content shown in the closed trigger. */
  triggerLabel?: string;
  /** Placeholder shown when triggerLabel is omitted. */
  placeholder?: string;
  /** Disables the selector. */
  isDisabled?: boolean;
  /** Shows loading state on the trigger. */
  isLoading?: boolean;
  /** Validation status. */
  status?: {type: 'warning' | 'error' | 'success'; message?: string};
  /** How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment; detached when variant is secondary or ghost); detached floats below as a separate element with spacing; tooltip reveals the message in an info-tip button. */
  statusVariant?: 'attached' | 'detached' | 'tooltip';
  /** Exact trigger height: sm 28px, md 32px, or lg 36px. */
  size?: 'sm' | 'md' | 'lg';
  /** Visual trigger style. Input is the bordered form treatment; secondary matches the secondary buttons of the active theme (borderless and neutral-filled by default); ghost is borderless and transparent to match ghost buttons. */
  variant?: 'input' | 'secondary' | 'ghost';
  /** Icon displayed at the start of the trigger. */
  startIcon?: IconName;
  /** Popup placement. */
  placement?: 'above' | 'below' | 'start' | 'end';
  /** Popup alignment along the placement axis. */
  alignment?: 'start' | 'center' | 'end';
  /** Called whenever the surface opens or closes, however it happened — trigger, keyboard, light dismiss, Escape, close(), or the imperative handle. */
  onOpenChange?: (isOpen: boolean) => void;
}

export const COMPLEX_SELECTOR_CONTRACT: ContractData = {
  name: 'ComplexSelector',
  baseTarget: 'trigger',
  core: {
    label: {kind: 'string', required: true},
    value: {kind: 'string', required: true},
    onChange: {kind: 'fn', required: false},
    children: {kind: 'content', required: true},
    triggerLabel: {kind: 'string', required: false},
    placeholder: {kind: 'string', required: false, default: 'Select...'},
    isDisabled: {kind: 'boolean', required: false},
    isLoading: {kind: 'boolean', required: false},
    status: {kind: 'record', required: false},
    statusVariant: {
      kind: 'enum',
      required: false,
      values: ['attached', 'detached', 'tooltip'],
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    variant: {
      kind: 'enum',
      required: false,
      values: ['input', 'secondary', 'ghost'],
      default: 'input',
    },
    startIcon: {kind: 'icon', required: false},
    placement: {
      kind: 'enum',
      required: false,
      values: ['above', 'below', 'start', 'end'],
      default: 'below',
    },
    alignment: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'start',
    },
    onOpenChange: {kind: 'fn', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'changeAction',
    'disabledMessage',
    'width',
    'renderTrigger',
    'handleRef',
    'contentXstyle',
    'onClick',
    'onKeyDown',
    'containerXstyle',
    'containerClassName',
    'containerStyle',
    'controlXstyle',
    'controlClassName',
    'controlStyle',
  ],
  divergesFromUpstream: [],
  typeOverrides: ['value', 'onChange', 'children'],
};
