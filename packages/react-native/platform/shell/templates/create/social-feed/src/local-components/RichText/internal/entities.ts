// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Entity parsing for RichText and ExpandableText: splits plain text into text runs and entities — links
 * (`http://` / `https://` addresses, trailing sentence punctuation left out), @mentions (ASCII handles: letters, digits,
 * `_` and inner dots) and #hashtags (any characters up to a space or punctuation). Only the kinds asked for are found.
 * Pure: the same text always gives the same segments; joining every segment's `text` gives the input back.
 */
export type EntityKind = 'mention' | 'hashtag' | 'link';

export interface TextSegment {
  /** `lead`: the emphasised run before the text (RichText `lead`, gap wave 3), never found by the parser. */
  readonly kind: 'text' | EntityKind | 'lead';
  /** The characters as written (`@ada`, `#trip`, `https://…`). */
  readonly text: string;
  /** Entities: the handle without `@`, the tag without `#`, or the address. Text runs: the text. */
  readonly value: string;
}

export const ALL_ENTITY_KINDS: readonly EntityKind[] = [
  'mention',
  'hashtag',
  'link',
];

const PATTERN =
  /(https?:\/\/[^\s<>"“”‘’]+)|(^|[^A-Za-z0-9_@])(@[A-Za-z0-9_](?:[A-Za-z0-9_.]*[A-Za-z0-9_])?)|(^|[^A-Za-z0-9_#&])(#[^\s#.,!?;:()[\]{}"'<>@“”‘’]+)/g;
const TRAILING_PUNCTUATION = /[.,!?;:)\]}'"’”]+$/;

export function parseEntities(
  input: string,
  kinds: readonly EntityKind[],
): TextSegment[] {
  const wanted = new Set(kinds);
  const segments: TextSegment[] = [];
  let cursor = 0;
  const pushText = (end: number) => {
    if (end > cursor) {
      const text = input.slice(cursor, end);
      segments.push({kind: 'text', text, value: text});
    }
  };
  if (wanted.size === 0) {
    return input ? [{kind: 'text', text: input, value: input}] : [];
  }
  PATTERN.lastIndex = 0;
  for (let match = PATTERN.exec(input); match; match = PATTERN.exec(input)) {
    let kind: EntityKind;
    let start: number;
    let text: string;
    if (match[1] !== undefined) {
      kind = 'link';
      start = match.index;
      text = match[1].replace(TRAILING_PUNCTUATION, '');
    } else if (match[3] !== undefined) {
      kind = 'mention';
      start = match.index + (match[2] ?? '').length;
      text = match[3];
    } else {
      kind = 'hashtag';
      start = match.index + (match[4] ?? '').length;
      text = match[5] ?? '';
    }
    if (!wanted.has(kind) || text.length < 2) {
      continue;
    }
    pushText(start);
    segments.push({kind, text, value: kind === 'link' ? text : text.slice(1)});
    cursor = start + text.length;
    PATTERN.lastIndex = cursor;
  }
  pushText(input.length);
  return segments;
}

/**
 * The segments with a lead run first (RichText/ExpandableText `lead`, gap wave 3): the lead, one space, then the text's
 * segments. An empty or missing lead leaves the segments as they are.
 */
export function withLead(
  lead: string | undefined,
  segments: TextSegment[],
): TextSegment[] {
  if (lead === undefined || lead === '') {
    return segments;
  }
  return [
    {kind: 'lead', text: lead, value: lead},
    {kind: 'text', text: ' ', value: ' '},
    ...segments,
  ];
}

/** The first `length` UTF-16 units of the segments (a surrogate pair is never split); an entity cut through keeps its full value. */
export function truncateSegments(
  segments: readonly TextSegment[],
  length: number,
): TextSegment[] {
  const out: TextSegment[] = [];
  let left = length;
  for (const segment of segments) {
    if (left <= 0) {
      break;
    }
    if (segment.text.length <= left) {
      out.push(segment);
      left -= segment.text.length;
    } else {
      // Never split a surrogate pair (an emoji or other astral character).
      const code = segment.text.charCodeAt(left - 1);
      const end = code >= 0xd800 && code <= 0xdbff ? left - 1 : left;
      const text = segment.text.slice(0, end);
      out.push({
        kind: segment.kind,
        text,
        value: segment.kind === 'text' ? text : segment.value,
      });
      left = 0;
    }
  }
  return out;
}
