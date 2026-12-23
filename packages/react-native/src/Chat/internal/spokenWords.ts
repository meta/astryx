// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/internal/spokenWords.ts
 * @input A chat row element (the newest ChatMessage of a ChatMessageList)
 * @output The words a screen reader should hear for it: the text its element tree spells out — string children, a
 *   Markdown source with its marks dropped (headings, emphasis, quotes, list bullets, table rules, link targets) — or
 *   '' when the row's words are not in its props (a wrapper component that renders them itself)
 * @position Read by ChatMessageList's completion announcement (`announceOnComplete`). Not exported.
 */
import React from 'react';
import {Markdown} from '../../Markdown/Markdown';

/** A Markdown source as words: marks dropped, link text kept, whitespace folded. */
export function spokenMarkdown(source: string): string {
  return source
    .replace(/^\s*```.*$/gm, '')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\|?[\s:|-]+\|?$/gm, '')
    .replace(/\|/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The words a row's element tree spells out in its props (see the file comment). */
export function spokenWords(node: React.ReactNode): string {
  const out: string[] = [];
  const visit = (value: React.ReactNode): void => {
    if (value === null || value === undefined || typeof value === 'boolean') {
      return;
    }
    if (typeof value === 'string' || typeof value === 'number') {
      out.push(String(value));
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!React.isValidElement(value)) {
      return;
    }
    const children = (value.props as {children?: React.ReactNode}).children;
    if (value.type === Markdown && typeof children === 'string') {
      out.push(spokenMarkdown(children));
      return;
    }
    visit(children);
  };
  visit(node);
  return out.join(' ').replace(/\s+/g, ' ').trim();
}
