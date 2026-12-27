// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CommandPalette (rn-library.md section 4). No runtime.
import type {SearchSource} from '../internal/searchSource';
import type {CommandPaletteProps} from './CommandPalette';

declare const source: SearchSource;
const open = {
  isOpen: true,
  onOpenChange: (_: boolean) => undefined,
  searchSource: source,
};

export const accepted: CommandPaletteProps[] = [
  open,
  {
    ...open,
    value: 'home',
    onValueChange: (_: string) => undefined,
    label: 'Go to',
    isInline: true,
    id: 'p',
    isHidden: false,
  },
  {
    ...open,
    input: null,
    footer: 'Footer',
    emptySearchText: 'Nothing',
    emptyBootstrapText: 'Type',
  },
];

export const rejected: CommandPaletteProps[] = [
  // prettier-ignore
  // @ts-expect-error searchSource is required
  {isOpen: true, onOpenChange: () => undefined},
  // prettier-ignore
  // @ts-expect-error onOpenChange is required
  {isOpen: true, searchSource: source},
  // prettier-ignore
  // @ts-expect-error renderItem is web-only (a render function)
  {...open, renderItem: () => null},
  // prettier-ignore
  // @ts-expect-error width is web-only
  {...open, width: 640},
  // prettier-ignore
  // @ts-expect-error maxHeight is web-only
  {...open, maxHeight: 480},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {...open, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {...open, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {...open, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {...open, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {...open, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop (label names the panel)
  {...open, accessibilityLabel: 'x'},
];
