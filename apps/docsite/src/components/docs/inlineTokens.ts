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
 * span" stays literal, matching what doc authors actually write. The swatch
 * tag grammar is the CLI's own, which the build writes to swatchGrammar.ts.
 */

import {SWATCH_GRAMMAR} from '../../generated/swatchGrammar';

/** A swatch tag, or the plain text around it. */
export type SwatchTextToken =
  | {type: 'text'; value: string}
  | {type: 'swatch'; token: string; mode: 'light' | 'dark'};

/** One piece of an authored inline string. */
export type InlineToken =
  | SwatchTextToken
  | {type: 'code'; value: string}
  | {type: 'strong'; value: string}
  | {
      type: 'link';
      href: string;
      /** Label text, with the backticks stripped when `isCodeLabel` is true. */
      label: string;
      /** True when the entire label was a single code span. */
      isCodeLabel: boolean;
    };

/**
 * A new pattern for a whole swatch tag (groups: token, mode) and for an
 * escaped tag (group: the `@`s past the first two), from the CLI's grammar.
 */
export function swatchPatterns(): {tag: RegExp; escaped: RegExp} {
  return {
    tag: new RegExp(SWATCH_GRAMMAR.tag, 'g'),
    escaped: new RegExp(SWATCH_GRAMMAR.escaped, 'g'),
  };
}

/** How an escaped tag shows: with one `@` fewer. */
export function unescapedSwatch(extraAts: string): string {
  return `{@${extraAts}swatch`;
}

// Group order: code, strong, link label, link href, swatch token, swatch mode,
// escaped tag's extra `@`s. The swatch groups come from the CLI's grammar.
const TOKEN = new RegExp(
  `\`([^\`]+)\`|\\*\\*([^\\s*](?:[^*]*[^\\s*])?)\\*\\*|\\[([^\\]]+)\\]\\(([^)]+)\\)|${SWATCH_GRAMMAR.tag}|${SWATCH_GRAMMAR.escaped}`,
  'g',
);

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

    const [whole, code, strong, linkLabel, linkHref, token, mode, escapedAts] =
      match;
    if (token != null && mode != null) {
      tokens.push({type: 'swatch', token, mode: mode as 'light' | 'dark'});
    } else if (escapedAts != null) {
      pushText(unescapedSwatch(escapedAts));
    } else if (code != null) {
      tokens.push({type: 'code', value: code});
    } else if (strong != null) {
      tokens.push({type: 'strong', value: strong});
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

/**
 * A link label that is not one code span, as text and swatch tags. A code
 * span in the label stays text with its backticks, as before, and a tag in
 * it stays as written.
 */
export function tokenizeLinkLabel(label: string): SwatchTextToken[] {
  const tokens: SwatchTextToken[] = [];
  const pushText = (value: string) => {
    const last = tokens[tokens.length - 1];
    if (last?.type === 'text') {
      last.value += value;
    } else {
      tokens.push({type: 'text', value});
    }
  };
  // A label holds no `]`, so it holds no link: only text, code and tags.
  for (const token of tokenizeInline(label)) {
    if (token.type === 'swatch') {
      tokens.push(token);
    } else if (token.type === 'code') {
      pushText(`\`${token.value}\``);
    } else if (token.type === 'strong') {
      pushText(`**${token.value}**`);
    } else if (token.type === 'text') {
      pushText(token.value);
    }
  }
  return tokens;
}
