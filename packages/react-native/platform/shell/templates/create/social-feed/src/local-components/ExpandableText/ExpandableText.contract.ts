// Copyright (c) Meta Platforms, Inc. and affiliates.

// Added here: core and lab have no expandable text. `children`, `type` (the reading types),
// `color` and `maxLines` keep core Text's names (`maxLines` is the collapsed line count here, default 3);
// `isExpanded` / `defaultIsExpanded` / `onExpandedChange` follow core Collapsible's open-state trio; `moreLabel`,
// `lessLabel`, `entities` and `onEntityPress` (the RichText addition's option) are this library's own, as are
// `lead` and `isSelectable` (RichText's).
// web-only, not offered here: Text's size, weight, justify, hasStrikethrough and hasTabularNumbers
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {RichTextEntity} from '../RichText/RichText.contract';

/** ExpandableText core contract: shared by iOS and Android. */
export interface ExpandableTextCoreProps extends AstryxSharedBaseProps {
  /** The plain text. */
  children: string;
  /** Lines shown while collapsed (core Text `maxLines`). Text that fits shows whole, with no control. */
  maxLines?: number;
  /** Whether the whole text shows (controlled). */
  isExpanded?: boolean;
  /** Whether the whole text shows at first (uncontrolled). */
  defaultIsExpanded?: boolean;
  /** Called with the new state when the reader expands or collapses the text. */
  onExpandedChange?: (isExpanded: boolean) => void;
  /** The inline control after the cut text. Default: the catalog's "more". */
  moreLabel?: string;
  /** The inline control after the expanded text. Default: the catalog's "less". */
  lessLabel?: string;
  /** Semantic text type (core Text, reading types). */
  type?: 'body' | 'large' | 'label' | 'supporting';
  /** Text colour (core Text). Defaults to secondary for the supporting type, primary for the others. */
  color?: 'primary' | 'secondary';
  /** Which entities become pressable spans (RichText). Unset: plain text. */
  entities?: ReadonlyArray<'mention' | 'hashtag' | 'link'>;
  /** Called with the pressed entity (RichText). A link then opens through the app's link handling. */
  onEntityPress?: (entity: RichTextEntity) => void;
  /** An emphasised run before the text, then a space (RichText `lead`): counted in the collapsed lines. */
  lead?: string;
  /** Lets the reader select and copy the words (RichText `isSelectable`); the More / Less control stays a button. */
  isSelectable?: boolean;
}

export const EXPANDABLE_TEXT_CONTRACT: ContractData = {
  name: 'ExpandableText',
  baseTarget: 'root',
  core: {
    children: {kind: 'string', required: true},
    maxLines: {kind: 'number', required: false, default: 3},
    isExpanded: {kind: 'boolean', required: false},
    defaultIsExpanded: {kind: 'boolean', required: false, default: false},
    onExpandedChange: {kind: 'fn', required: false},
    moreLabel: {kind: 'string', required: false},
    lessLabel: {kind: 'string', required: false},
    type: {
      kind: 'enum',
      required: false,
      values: ['body', 'large', 'label', 'supporting'],
      default: 'body',
    },
    color: {kind: 'enum', required: false, values: ['primary', 'secondary']},
    entities: {kind: 'array', required: false},
    onEntityPress: {kind: 'fn', required: false},
    lead: {kind: 'string', required: false},
    isSelectable: {kind: 'boolean', required: false, default: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'size',
    'weight',
    'justify',
    'hasStrikethrough',
    'hasTabularNumbers',
  ],
  divergesFromUpstream: [],
  typeOverrides: [],
};
