// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/FormLayout/FormLayout.doc.mjs) with this library's additions (./FormLayout.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   defaultEntryErrorBehavior (the fields here have no typed-entry rejection message of their own yet)
//   xstyle (web styling input)
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the container.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** FormLayout core contract: shared by iOS and Android. */
export interface FormLayoutCoreProps extends AstryxSharedBaseProps {
  /** Controls field arrangement. Vertical stacks top-to-bottom, horizontal uses one fractional grid track per field in logical inline order, and horizontal-labels uses CSS Grid with labels beside inputs on the inline-start side (collapsing to vertical when the viewport is <=480px). */
  direction?: 'vertical' | 'horizontal' | 'horizontal-labels';
  /** The state the form treats as its default, so only the exception shows an optional/required indicator. With "optional", only fields marked isRequired show an indicator; with "required", only fields marked isOptional do. A field that restates the default shows nothing. Under "required" the unmarked fields also expose aria-required so screen readers match the visual default; aria-required only, never the native required attribute. CheckboxInput, Switch and CheckboxList are the exception: an unchecked box, an off switch or an empty group is an answer, so they take no required state from the default. A CheckboxInput or Switch is required only through its own isRequired. Leave unset for today's per-field behavior. */
  defaultOptionality?: 'optional' | 'required';
  /** Form fields to arrange. Accepts Astryx inputs (TextInput, Selector, etc.) and Field-wrapped custom controls. */
  children?: React.ReactNode;
}

export const FORM_LAYOUT_CONTRACT: ContractData = {
  name: 'FormLayout',
  baseTarget: 'container',
  core: {
    direction: {
      kind: 'enum',
      required: false,
      values: ['vertical', 'horizontal', 'horizontal-labels'],
      default: 'vertical',
    },
    defaultOptionality: {
      kind: 'enum',
      required: false,
      values: ['optional', 'required'],
    },
    children: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['defaultEntryErrorBehavior', 'xstyle'],
  divergesFromUpstream: [],
  typeOverrides: [],
};
