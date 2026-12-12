// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Link/Link.doc.mjs) with this library's additions (./Link.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (web link component)
//   target (HTML link target; a native link opens through the app opener (LinkProvider))
//   rel (HTML link relationship)
//   download (browser download of the linked URL; a native opener hands the URL to the system)
//   referrerPolicy (type "HTMLAttributeReferrerPolicy" has no portable definition yet)
//   type (a link takes the type of the text around it)
//   ref (web element reference)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   icon (a link such as "All orders" with a back arrow: the web puts an Icon element inside the link's children; a native link's words are one text run, so the glyph is its own slot, drawn before the words in the link's colour and inside its press target)
// library additions (core does not document them; offered on iOS and Android): onPress, icon
// type overrides:
//   onClick (doc type replaced by `(event: MouseEvent) => void`, DECISIONS A5)
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Link core contract: shared by iOS and Android. */
export interface LinkCoreProps extends AstryxSharedBaseProps {
  /** Accessible label (aria-label). Only use when children are not self-descriptive (e.g. icon-only links). Omit for text links; the link text is the accessible name. */
  label?: string;
  /** Link destination URL. Astryx-owned links and clickable surfaces block javascript:, vbscript:, and data:text/html after control-character removal, outer-whitespace trimming, and case-insensitive scheme inspection. The same rule covers native anchors, custom routers, Markdown links, and every activation method. Relative paths, fragments, protocol-relative URLs, HTTP(S), mailto, tel, safe custom schemes, and accepted downloads keep their existing behavior. A rejected destination renders inertly without invoking a custom router. There is no bypass prop; exceptional behavior requires caller-owned custom rendering outside this guarantee. Images and other resource URLs have separate policies. */
  href?: string;
  /** Always show underline */
  hasUnderline?: boolean;
  /** Disables the link. It cannot navigate or run `onClick`, keeps its Tab stop, and is announced as disabled. */
  isDisabled?: boolean;
  /** Opens in new tab with external icon and safe rel tokens */
  isExternalLink?: boolean;
  /** Screen-reader text announcing that an external link opens in a new tab. Override for localization. */
  newTabLabel?: string;
  /** Click event handler */
  onClick?: () => void;
  /** Tooltip text displayed on hover */
  tooltip?: string;
  /** Applies base font sizing */
  isStandalone?: boolean;
  /** Explicit font size override forwarded to Text. */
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
  /** Font weight override forwarded to Text. */
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  /** Text color forwarded to Text. */
  color?:
    'primary' | 'secondary' | 'disabled' | 'placeholder' | 'accent' | 'inherit';
  /** Display type for Text. */
  display?: 'inline' | 'block';
  /** Maximum lines before truncation. */
  maxLines?: number;
  /** Link content */
  children: string;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** A glyph before the words, in the link's colour, inside the same press target (a back arrow on "All orders"). Mirrored in RTL like the icon itself is. */
  icon?: IconName;
}

export const LINK_CONTRACT: ContractData = {
  name: 'Link',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: false},
    href: {kind: 'string', required: false},
    hasUnderline: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    isExternalLink: {kind: 'boolean', required: false, default: false},
    newTabLabel: {
      kind: 'string',
      required: false,
      default: '(opens in new tab)',
    },
    onClick: {kind: 'fn', required: false},
    tooltip: {kind: 'string', required: false},
    isStandalone: {kind: 'boolean', required: false, default: false},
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
    weight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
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
      default: 'accent',
    },
    display: {
      kind: 'enum',
      required: false,
      values: ['inline', 'block'],
      default: 'inline',
    },
    maxLines: {kind: 'number', required: false, default: 0},
    children: {kind: 'string', required: true},
    onPress: {kind: 'fn', required: false},
    icon: {kind: 'icon', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['as', 'target', 'rel', 'download', 'referrerPolicy', 'type', 'ref'],
  divergesFromUpstream: ['onPress', 'icon'],
  typeOverrides: ['onClick'],
};
