// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/presentation.ts
 * @input A menu's `presentation`, whether a system menu host is here, whether the owner adds React header/footer content,
 *   and the rows described as data (describeMenuOrReason)
 * @output Which surface draws the menu (the system menu, or the drawn popover / sheet) and, when the system menu was
 *   possible to ask for but is not used, the reason in words that name the row or the cause
 * @position DropdownMenu, MoreMenu and ContextMenu (explicit native vs drawn). Selector's iOS
 *   `menuStyle` uses `explainOptionsMenu`. The exported `resolveMenuPresentation` is the same rule for tests and docs.
 * Rule: 'auto' (the default) and 'native' use the system menu when a host is here and every row describes as data;
 *   otherwise they draw the popover, and 'native' logs a development warning with the reason. 'popover',
 *   'bottom-sheet' and 'adaptive' always draw.
 */
export type MenuPresentationRequest =
  'auto' | 'native' | 'popover' | 'bottom-sheet' | 'adaptive';

export interface MenuPresentationResolution {
  /** `native`: the system menu (UIMenu through the host); `drawn`: the library's popover or sheet. */
  readonly kind: 'native' | 'drawn';
  /** Why the menu is drawn when the system menu was asked for or allowed ('auto'/'native'); undefined otherwise. */
  readonly reason?: string;
}

/** The surface for a request, given what is here. `rowsReason` is describeMenuOrReason's reason, or undefined when the rows describe. */
export function resolveMenuPresentation(input: {
  readonly presentation: MenuPresentationRequest;
  readonly hasSystemMenuHost: boolean;
  readonly hasReactHeaderOrFooter?: boolean;
  readonly rowsReason?: string | undefined;
}): MenuPresentationResolution {
  const {presentation} = input;
  if (presentation !== 'auto' && presentation !== 'native') {
    return {kind: 'drawn'};
  }
  if (!input.hasSystemMenuHost) {
    return {kind: 'drawn', reason: NO_HOST};
  }
  if (input.hasReactHeaderOrFooter === true) {
    return {
      kind: 'drawn',
      reason:
        'the menu has a React header or footer (only a plain-text header becomes the system menu title)',
    };
  }
  if (input.rowsReason !== undefined) {
    return {kind: 'drawn', reason: input.rowsReason};
  }
  return {kind: 'native'};
}

/** The no-host reason: one warning per session for every component (Android runs would otherwise warn per menu). */
export const NO_HOST =
  'there is no system menu host here (the system menu is iOS-only: Android and the web draw the menu)';

/** A plain-text header beside a title (a byline): the system menu has one title, so the menu draws. */
export const HEADER_AND_TITLE =
  'the menu has a header and a title (the system menu has one title)';

const warned = new Set<string>();

/** Development warning for a `presentation="native"` menu that draws (once per component and reason). */
export function warnNativeFallback(
  component: string,
  presentation: MenuPresentationRequest,
  resolution: MenuPresentationResolution,
): void {
  if (
    !__DEV__ ||
    presentation !== 'native' ||
    resolution.kind === 'native' ||
    resolution.reason === undefined
  ) {
    return;
  }
  const key =
    resolution.reason === NO_HOST
      ? NO_HOST
      : `${component}\n${resolution.reason}`;
  if (warned.has(key)) {
    return;
  }
  warned.add(key);
  console.warn(
    `Astryx: ${component} asked for presentation 'native', but ${resolution.reason}; showing the drawn menu instead.`,
  );
}

/** Test seam: forget which fallbacks were already warned about. */
export function resetNativeFallbackWarnings(): void {
  warned.clear();
}
