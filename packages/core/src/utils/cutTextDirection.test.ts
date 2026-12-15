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

  it('counts a non-letter as right-to-left exactly when the classifier does', () => {
    // Beside a Latin letter, a character the range test counts as
    // right-to-left makes the text mixed, which takes no direction.
    const differences = characters
      .filter(
        character =>
          !LETTER.test(character) &&
          (cutTextDirection(`a${character}`).dir === undefined) !==
            hasStrongRightToLeft(character),
      )
      .map(character => character.codePointAt(0)!.toString(16));
    expect(differences).toEqual([]);
  });

  it.each(['iOS، Android', '12،5', '۝12'])(
    'gives "%s" the direction ltr: an Arabic sign is not a letter',
    label => {
      expect(cutTextDirection(label).dir).toBe('ltr');
    },
  );
});
