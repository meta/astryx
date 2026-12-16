// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Scripted streaming: an answer is a list of parts (data.ts); a reply reveals it token by token on a timer, never from
 * a network. A token is a run of whitespace and the word after it, so the revealed prefix is always the source text up
 * to a word boundary (the library Markdown parses a growing prefix with `isStreaming`); an image part is one token.
 */
import type {ModeId, Part, ScriptId} from './data';
import {SCRIPTS} from './data';

/** The streaming clock: the thinking phase per mode, then one tick every TICK_MS revealing TOKENS_PER_TICK tokens. */
export const STREAM_TIMING = {
  thinkQuickMs: 700,
  thinkLongMs: 2400,
  tickMs: 40,
  tokensPerTick: 2,
} as const;

export function thinkingMs(mode: ModeId): number {
  return mode === 'think'
    ? STREAM_TIMING.thinkLongMs
    : STREAM_TIMING.thinkQuickMs;
}

function words(text: string): string[] {
  return text.match(/\s*\S+/g) ?? [];
}

export function partTokens(part: Part): number {
  return part.kind === 'image'
    ? 1
    : words(part.kind === 'code' ? part.code : part.text).length;
}

export function totalTokens(parts: readonly Part[]): number {
  return parts.reduce((sum, part) => sum + partTokens(part), 0);
}

export function scriptTokens(script: ScriptId): number {
  return totalTokens(SCRIPTS[script]);
}

/** The parts as far as `revealed` tokens reach: whole parts, then a cut prefix of the part being written. */
export function revealParts(parts: readonly Part[], revealed: number): Part[] {
  const shown: Part[] = [];
  let budget = revealed;
  for (const part of parts) {
    if (budget <= 0) {
      break;
    }
    const count = partTokens(part);
    if (count <= budget) {
      shown.push(part);
      budget -= count;
      continue;
    }
    if (part.kind === 'code') {
      shown.push({...part, code: words(part.code).slice(0, budget).join('')});
    } else if (part.kind === 'markdown' || part.kind === 'text') {
      shown.push({...part, text: words(part.text).slice(0, budget).join('')});
    }
    budget = 0;
  }
  return shown;
}

/** The answer as text to copy or share: Markdown source as written, code as code, an image as its caption. */
export function copyText(parts: readonly Part[]): string {
  return parts
    .map(part =>
      part.kind === 'code'
        ? part.code
        : part.kind === 'image'
          ? part.caption
          : part.text,
    )
    .join('\n\n')
    .trim();
}

/** The answer as words to speak: Markdown marks dropped (headings, emphasis, quotes, table rules, list bullets). */
export function spokenText(parts: readonly Part[]): string {
  return parts
    .map(part => {
      if (part.kind === 'image') {
        return part.caption;
      }
      if (part.kind === 'code') {
        return part.code;
      }
      return part.text
        .replace(/^\s*#{1,6}\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/^\s*[-*]\s+/gm, '')
        .replace(/^\|?[-|\s]+\|?$/gm, '')
        .replace(/\|/g, ' ')
        .replace(/[*_`]/g, '');
    })
    .join('\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
