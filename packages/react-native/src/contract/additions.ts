// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/contract/additions.ts
 * @input None (type definitions)
 * @output `RNAdditions`, the object every `<Name>.additions.ts` exports, and the upstream contract model it uses
 * @position Read by scripts/contracts/generate.ts (rn-library.md section 5). The upstream types are restated
 *   here because library sources may not import upstream/; scripts/contracts/types-drift.test.ts fails when
 *   they stop matching the vendored upstream/native/src/contract/{types,fromComponentDoc}.ts.
 */
import type {BaseTarget} from './base';

export type {BaseTarget};

/** Native platforms, in the order AST-082 lists them (upstream platforms.ts). RN builds `ios` and `android`. */
export type NativePlatform = 'ios' | 'android' | 'macos' | 'windows';

/** A prop type every supported platform language can express (AST-082 FR4). */
export type PropType =
  | {kind: 'string'}
  | {kind: 'number'}
  | {kind: 'boolean'}
  | {kind: 'enum'; values: readonly string[]}
  | {kind: 'numberEnum'; values: readonly number[]}
  | {kind: 'array'; of: PropType}
  | {kind: 'record'; fields: Readonly<Record<string, PropSpec>>}
  | {kind: 'fn'; args: readonly PropType[]}
  | {kind: 'content'}
  | {kind: 'icon'}
  | {kind: 'textOrBoolean'}
  | {kind: 'named'; name: string};

export interface PropSpec {
  readonly type: PropType;
  readonly optional?: boolean;
  readonly doc?: string;
}

export type PropMap = Readonly<Record<string, PropSpec>>;

/** A `libraryProps` entry: a portable prop spec, plus the parameter names a callback's emitted type uses. */
export interface LibraryPropSpec extends PropSpec {
  readonly params?: readonly string[];
}

/** A web prop left out of the core contract, with the reason. */
export interface WebOnlyProp {
  readonly name: string;
  readonly reason: string;
}

/** The output of upstream `fromComponentDoc`. */
export interface ComponentContract {
  readonly name: string;
  readonly baseTarget: BaseTarget;
  readonly types: Readonly<Record<string, PropMap>>;
  readonly core: PropMap;
  readonly platforms: Readonly<Partial<Record<NativePlatform, PropMap>>>;
  readonly webOnly: readonly WebOnlyProp[];
  readonly projections?: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
  readonly sameMeaning?: readonly string[];
}

/** Typed slots for documented free-form content: `text` words, `content` child parts, `icon` a shared icon name. */
export type SlotKind = 'text' | 'content' | 'icon';

/** Upstream `NativeAdditions`: what the native package adds to one core component (fromComponentDoc.ts). */
export interface NativeAdditions {
  readonly name: string;
  readonly baseTarget: BaseTarget;
  /** `file` relative to core's `src` without `.doc.mjs` (`Stack` means `Stack/Stack`); `component` for multi-component docs. */
  readonly doc?: {readonly file: string; readonly component?: string};
  readonly slots?: Readonly<Record<string, SlotKind>>;
  readonly callbacks?: readonly string[];
  readonly sameMeaning?: Readonly<Record<string, string>>;
  readonly types?: Readonly<Record<string, PropMap>>;
  readonly typeNames?: Readonly<Record<string, string>>;
  readonly platforms?: Readonly<Partial<Record<NativePlatform, PropMap>>>;
  readonly projections?: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
  readonly webOnly?: Readonly<Record<string, string>>;
  readonly onlyOn?: Readonly<
    Record<
      string,
      {readonly platforms: readonly NativePlatform[]; readonly reason: string}
    >
  >;
}

/** A component's own forwarded handle: its exported type name and, in a few words, what it acts on and offers. */
export interface RNNamedHandle {
  readonly name: string;
  readonly doc: string;
}

/**
 * The RN extension of `NativeAdditions` (rn-library.md section 5). Where upstream has
 * `packages/native/src/components/<Name>.ts`, its object is copied unchanged and extended only under
 * `platforms.ios` / `platforms.android` and the fields below; the generator fails on any other drift.
 */
export interface RNAdditions extends Omit<NativeAdditions, 'doc'> {
  /**
   * Where the core doc lives when it is not `<Folder>/<Name>.doc.mjs`. `null` for a name with no core
   * `.doc.mjs`: the contract is hand-written and `contractFrom` names the core source.
   */
  readonly doc?: {readonly file: string; readonly component?: string} | null;
  /**
   * Prop names declared here ahead of upstream (DECISIONS A1/A2), each with its reason. Printed in the
   * contract header, listed in `<NAME>_CONTRACT.divergesFromUpstream`, and exempt from the upstream drift check.
   */
  readonly divergesFromUpstream?: Readonly<Record<string, string>>;
  /** Doc type text replaced before parsing (DECISIONS A5), e.g. `{onOpenChange: '(isOpen: boolean) => void'}`. */
  readonly typeOverrides?: Readonly<Record<string, string>>;
  /** For names without a `.doc.mjs`: the core source the hand-written contract was reduced from. */
  readonly contractFrom?: string;
  /**
   * The ref the component forwards: `InputHandle` (DECISIONS A6) for input fields with baseTarget `control`, or a
   * component's own named handle with the part it acts on (List's `ListHandle`: its own scroller in data mode).
   */
  readonly handle?: 'InputHandle' | RNNamedHandle;
  /**
   * Named types the doc references (after `typeOverrides`) that library code already defines, each mapped to
   * its module path relative to `src/` without extension, e.g. `{ThemeDefinition: 'theme/generated/Tokens'}`.
   * The contract imports the type instead of declaring a portable record from `types`. Only for a type no
   * portable record can express (a whole generated theme, a strings catalog); every entry must be referenced
   * by a prop and must not also appear in `types`. Printed in the contract header.
   */
  readonly typeImports?: Readonly<Record<string, string>>;
  /**
   * LIBRARY ADDITION props (gap wave 2): props core's doc does not document and upstream does not list, added to the
   * core contract (offered on iOS and Android alike, so app code typed against the shared view can use them) with
   * their portable type and doc. Each name must also be in `divergesFromUpstream` with its reason; a name the core doc
   * documents, lists web-only or a platform map offers fails the run. Printed in the contract header.
   */
  readonly libraryProps?: Readonly<Record<string, LibraryPropSpec>>;
  /**
   * Core's pixel values for a projected enum prop whose core type is a union of names and numbers (Avatar `size`:
   * `'xsm' | … | 'xl' | 16 | 20 | …`). Upstream keeps only the names (a mixed union has no Swift or Kotlin enum form);
   * TypeScript can say both, so the RN contract offers the numbers beside the names. Each prop must be a core enum of the
   * contract and also be in `divergesFromUpstream` with its reason. Printed in the contract header.
   */
  readonly numericValues?: Readonly<Record<string, readonly number[]>>;
  /**
   * LIBRARY ADDITION values (gap wave 3) on a core enum prop: names core's union does not have, added after core's own
   * (IconButton `size`: `'xl'` beside core's `sm | md | lg`, for media transport rows). Each prop must be a core enum of
   * the contract, every value must be new, and the prop must be in `divergesFromUpstream` with its reason. Printed in the
   * contract header.
   */
  readonly libraryValues?: Readonly<Record<string, readonly string[]>>;
  /**
   * LIBRARY DEFAULTS: a core enum prop whose library default differs from core's documented one (menus'
   * `presentation: 'auto'`). The value must be one of the prop's values (core's or libraryValues) and the prop must be in
   * `divergesFromUpstream` with its reason. Replaces the contract's `default`; `null` drops it, for a prop whose unset
   * value means "another prop decides" (the date family's deprecated `nativePicker`: unset, `presentation` decides).
   */
  readonly libraryDefaults?: Readonly<Record<string, string | null>>;
  /**
   * The library's own doc text for a core prop whose core doc describes web behaviour (DropdownMenu `renderTrigger`'s
   * pointer and keyboard press model). The prop must be in `divergesFromUpstream`. Replaces the contract's doc comment.
   */
  readonly docOverrides?: Readonly<Record<string, string>>;
  /**
   * The library's doc text for a platform-view prop that upstream's platform map declares without one (Selector's
   * `menuStyle`): the words of each `<Name><Platform>Props` member, keyed by platform and prop. The prop must be in that
   * platform's map and carry no doc there. Upstream's object stays unchanged; the text joins the contract only.
   */
  readonly platformDocs?: Readonly<
    Partial<Record<'ios' | 'android', Readonly<Record<string, string>>>>
  >;
  /**
   * Icon slots (gap wave 3) that also take a React element: core types the slot `ReactNode` (an Astryx Icon element, or
   * an SVG component), which the native contract narrows to a shared icon name. TypeScript can say both, so the RN type
   * is `IconName | React.ReactElement`. Each prop must be an `icon` prop of the contract (core or `libraryProps`) and be
   * in `divergesFromUpstream` with its reason. Printed in the contract header.
   */
  readonly elementSlots?: readonly string[];
}
