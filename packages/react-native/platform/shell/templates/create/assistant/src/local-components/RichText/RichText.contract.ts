// Copyright (c) Meta Platforms, Inc. and affiliates.

// Added here: core and lab have no entity-aware text (core Markdown renders links from markup,
// not @mentions or #tags in plain text). `children`, `type` (the reading types), `color` and `maxLines` keep core Text's
// names and defaults; `entities` and `onEntityPress` are this library's own, and so are `lead` (an
// emphasised run before the text, the author's name) and `isSelectable` (core's boolean naming; core Text selects
// through the browser and has no prop). Links open through the shared navigation
// rule (Link's `href` rule) and the app's LinkProvider.
// web-only, not offered here: Text's size, weight, justify, hasStrikethrough and hasTabularNumbers (not part of a
// paragraph of entities here)
// diverges from upstream: none (no upstream contract)
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** An entity a reader pressed: its kind, its characters as written, and its value (handle, tag or address). */
export interface RichTextEntity {
  readonly kind: 'mention' | 'hashtag' | 'link' | 'lead';
  readonly text: string;
  readonly value: string;
}

/** RichText core contract: shared by iOS and Android. */
export interface RichTextCoreProps extends AstryxSharedBaseProps {
  /** The plain text to scan for entities. */
  children: string;
  /** Semantic text type (core Text, reading types). */
  type?: 'body' | 'large' | 'label' | 'supporting';
  /** Text colour (core Text). Defaults to secondary for the supporting type, primary for the others. */
  color?: 'primary' | 'secondary';
  /** Maximum lines before the text is cut with an ellipsis; 0 means no limit (core Text). */
  maxLines?: number;
  /** Which entities become pressable spans. */
  entities?: ReadonlyArray<'mention' | 'hashtag' | 'link'>;
  /** Called with the pressed entity. A link then opens through the app's link handling. */
  onEntityPress?: (entity: RichTextEntity) => void;
  /** An emphasised run drawn before the text, then a space (an author's name before a caption): the semibold weight in the paragraph's colour. With onEntityPress it is a link span reported as `{kind: 'lead'}`. */
  lead?: string;
  /** Lets the reader select and copy the words (React Native `selectable`). Entity spans stay pressable by a tap; a hold starts the system selection and never opens a span. Whether a span tap still activates while a selection is shown is the platform's (see the gaps). */
  isSelectable?: boolean;
}

export const RICH_TEXT_CONTRACT: ContractData = {
  name: 'RichText',
  baseTarget: 'root',
  core: {
    children: {kind: 'string', required: true},
    type: {
      kind: 'enum',
      required: false,
      values: ['body', 'large', 'label', 'supporting'],
      default: 'body',
    },
    color: {kind: 'enum', required: false, values: ['primary', 'secondary']},
    maxLines: {kind: 'number', required: false, default: 0},
    entities: {
      kind: 'array',
      required: false,
      default: ['mention', 'hashtag', 'link'],
    },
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
