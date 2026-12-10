// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/contract/base.ts
 * @input None (type definitions)
 * @output The shared base props, the one forwarded handle, and the data twin of a generated contract
 * @position Imported by every generated `<Name>.contract.ts` and every component (rn-library.md section 3.1).
 *   Library-internal: the root barrel does not re-export src/contract, apart from `InputHandle` (src/helpers).
 */

/** The shared base every platform carries (AST-082 FR7). Attached to the component's baseTarget. */
export interface AstryxSharedBaseProps {
  /** Stable identifier: testID and nativeID on the base target. */
  id?: string;
  /** Removes the component from layout and from the accessibility tree without unmounting it. */
  isHidden?: boolean;
}

/** Identical members; kept separate so a name with no generated contract still carries them (A §1.3). */
export type RNBaseProps = AstryxSharedBaseProps;

/**
 * The only ref any component forwards (DECISIONS A6): input fields, on their control. Public on the root API:
 * `const field = React.useRef<InputHandle>(null); <TextInput ref={field} … />; field.current?.focus()`.
 * @since 0.1.0
 */
export interface InputHandle {
  focus(): void;
  blur(): void;
  isFocused(): boolean;
}

/** The part of a component its base props attach to (AST-082 FR7). */
export type BaseTarget = 'root' | 'trigger' | 'control' | 'container';

/** One prop of a contract as data: its portable kind, whether it is required, closed values and doc default. */
export interface ContractPropData {
  readonly kind: string;
  readonly required: boolean;
  readonly values?: readonly (string | number)[];
  readonly default?: unknown;
}

/** Data twin of a generated contract; emitted as `<CONSTANT_CASE_NAME>_CONTRACT` beside the types. */
export interface ContractData {
  readonly name: string;
  readonly baseTarget: BaseTarget;
  readonly core: Readonly<Record<string, ContractPropData>>;
  readonly platforms: {
    readonly ios: readonly string[];
    readonly android: readonly string[];
  };
  /** Projected core props: each native value and the one web value it means. */
  readonly projections: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
  /** Core-doc props not offered on iOS or Android. */
  readonly webOnly: readonly string[];
  readonly divergesFromUpstream: readonly string[];
  readonly typeOverrides: readonly string[];
}
