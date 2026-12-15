// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/PowerSearch/PowerSearchToken.tsx by A §1.2
// Core exports `PowerSearchToken({config, filter, field, operator, maxLength, onClick, onRemove, isDisabled,
// timezoneID}:
// PowerSearchTokenProps)` (vendored at main d34fe915). Its
// core's types file is not vendored, so each member's type is read from how the source uses it: `config`, `filter`, `field`
// and `operator` are the PowerSearch records (declared in the generated PowerSearch contract and imported here, not
// redeclared); `maxLength` is used in arithmetic (a required number); `onClick` is checked before use and wrapped in a
// handler that stops the DOM event, so its portable form is an optional press with no arguments; `onRemove` and
// `isDisabled` are passed to Token's optional props. `timezoneID` (added at main d34fe915) is the zone a date value is read and written in; the
// portable value types (string, enum) carry no date, so it is accepted and has nothing to act on. Nothing in the source is
// web-only.
// web-only, not offered here: none
// diverges from upstream: onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {
  PowerSearchConfig,
  PowerSearchField,
  PowerSearchFilter,
  PowerSearchOperator,
} from './PowerSearch.contract';

/** PowerSearchToken core contract: shared by iOS and Android. */
export interface PowerSearchTokenCoreProps extends AstryxSharedBaseProps {
  /** The PowerSearch configuration (resolves enum value labels). */
  config: PowerSearchConfig;
  /** The filter this token shows. */
  filter: PowerSearchFilter;
  /** The filter's field (its label starts the token). */
  field: PowerSearchField;
  /** The filter's operator (its label follows the field's). */
  operator: PowerSearchOperator;
  /** Max character length for the whole token text; the value is cut to fit, never below 10 characters. */
  maxLength: number;
  /** Called on a press of the token (PowerSearch opens the filter editor). */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** Called on a press of the remove button; without it no remove button is drawn. */
  onRemove?: () => void;
  /** Disables the token and its remove button. */
  isDisabled?: boolean;
  /** The zone a date value reads in (core); the portable value types carry no date, so it changes nothing here. */
  timezoneID?: string;
}

export const POWER_SEARCH_TOKEN_CONTRACT: ContractData = {
  name: 'PowerSearchToken',
  baseTarget: 'root',
  core: {
    config: {kind: 'named', required: true},
    filter: {kind: 'named', required: true},
    field: {kind: 'named', required: true},
    operator: {kind: 'named', required: true},
    maxLength: {kind: 'number', required: true},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    onRemove: {kind: 'fn', required: false},
    isDisabled: {kind: 'boolean', required: false},
    timezoneID: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: ['onPress'],
  typeOverrides: [],
};
