// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {hasStrongRightToLeft} from '../i18n/firstStrongDirection';
import {cutTextDirection} from './cutTextDirection';

const ASSIGNED = /\p{Assigned}/u;
const LETTER = /\p{Letter}/u;

function assignedCharacters(): string[] {
  const characters: string[] = [];
  for (let codePoint = 0; codePoint < 0x30000; codePoint++) {
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      continue;
    }
    const character = String.fromCodePoint(codePoint);
    if (ASSIGNED.test(character)) {
      characters.push(character);
    }
  }
  return characters;
}

describe('cutTextDirection range test', () => {
  const characters = assignedCharacters();

  it('gives every letter the direction the full classifier gives it', () => {
    const differences = characters.filter(
      character =>
        LETTER.test(character) &&
        cutTextDirection(character).dir !==
          (hasStrongRightToLeft(character) ? 'rtl' : 'ltr'),
    );
    expect(differences).toEqual([]);
  });

  it('counts no character as right-to-left that the classifier does not', () => {
    const extra = characters
      .filter(
        character =>
          !LETTER.test(character) &&
          cutTextDirection(`a${character}`).dir !== cutTextDirection('a').dir &&
          !hasStrongRightToLeft(character),
      )
      .map(character => character.codePointAt(0)!.toString(16));
    expect(extra).toEqual([]);
  });

  it.each([
    ['iOS، Android', 'ltr'],
    ['Red، Green، Blue', 'ltr'],
    ['12،5', 'ltr'],
    ['۝12', 'ltr'],
    ['تقرير، شهري', 'rtl'],
  ])(
    'gives "%s" the direction %s: an Arabic sign is not a letter',
    (label, dir) => {
      expect(cutTextDirection(label).dir).toBe(dir);
    },
  );
});
