// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The parse half of the inline-markdown subset authored docs may use: code
 * spans, links, a code span used as a whole link label, and swatch tags
 * (`{@swatch <token> <mode>}`), which the CLI keeps for this site. Split out of
 * inlineMarkdown.tsx so it carries no React or StyleX and can be unit tested
 * directly (the docsite suite runs in plain node, without the StyleX
 * transform).
 *
 * Deliberately not a markdown parser. Nesting beyond "the label is one code
 * span" stays literal, matching what doc authors actually write.
 */

/** One piece of an authored inline string. */
export type InlineToken =
  | {type: 'text'; value: string}
  | {type: 'code'; value: string}
  | {
      type: 'link';
      href: string;
      /** Label text, with the backticks stripped when `isCodeLabel` is true. */
      label: string;
      /** True when the entire label was a single code span. */
      isCodeLabel: boolean;
    }
  | {type: 'swatch'; token: string; mode: 'light' | 'dark'};

const TOKEN =
  /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\{@swatch +(--color-[a-z0-9-]+) +(light|dark) *\}|\{@@(@*)swatch/g;

/** A link label that is entirely one code span, e.g. [`<Theme>`](/x). */
const CODE_LABEL = /^`([^`]+)`$/;

/**
 * Split an authored inline string into text, code, link, and swatch tokens.
 * An escaped tag, `{@@swatch …}`, is text with one `@` fewer.
 */
export function tokenizeInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  // An escaped swatch tag is text: it joins the text around it.
  const pushText = (value: string) => {
    const last = tokens[tokens.length - 1];
    if (last?.type === 'text') {
      last.value += value;
    } else {
      tokens.push({type: 'text', value});
    }
  };

  for (const match of text.matchAll(TOKEN)) {
    if (match.index > lastIndex) {
      pushText(text.slice(lastIndex, match.index));
    }

    const [whole, code, linkLabel, linkHref, token, mode, escapedAts] = match;
    if (token != null && mode != null) {
      tokens.push({type: 'swatch', token, mode: mode as 'light' | 'dark'});
    } else if (escapedAts != null) {
      pushText(`{@${escapedAts}swatch`);
    } else if (code != null) {
      tokens.push({type: 'code', value: code});
    } else if (linkLabel != null && linkHref != null) {
      const codeLabel = CODE_LABEL.exec(linkLabel);
      tokens.push({
        type: 'link',
        href: linkHref,
        label: codeLabel != null ? codeLabel[1] : linkLabel,
        isCodeLabel: codeLabel != null,
      });
    }

    lastIndex = match.index + whole.length;
  }

  if (lastIndex < text.length) {
    pushText(text.slice(lastIndex));
  }

  return tokens;
}
