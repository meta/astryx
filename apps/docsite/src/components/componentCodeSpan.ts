// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file componentCodeSpan.ts
 * @input The text of an inline code span and a test for documented names
 * @output The component or hook name the span refers to, or null
 * @position Shared by codeLinkifiers.ts (docs pages) and
 *   changelogComponentLinks.ts (changelog sections that link only marked
 *   names), so both read a code span by the same rule.
 */

/**
 * A span refers to a component when its text, apart from leading and
 * trailing whitespace, is one documented name, that name with an `XDS`
 * prefix, or one JSX tag of such a name: `<Name>` or `<Name />`. Matching is
 * case-sensitive: `button` is the HTML element, `Button` the component.
 */
export function componentCodeSpanName(
  code: string,
  isDocumented: (name: string) => boolean,
): string | null {
  const text = code.trim();
  const jsx = /^<([A-Z][A-Za-z\d]*)\s*\/?>$/.exec(text);
  const name = jsx != null ? jsx[1] : text;
  if (isDocumented(name)) {
    return name;
  }
  if (name.startsWith('XDS') && isDocumented(name.slice(3))) {
    return name.slice(3);
  }
  return null;
}
