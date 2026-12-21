// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {hasStrongRightToLeft} from '../i18n/firstStrongDirection';
import {cutLabelDirection} from './cutLabelDirection';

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

describe('cutLabelDirection', () => {
  const characters = assignedCharacters();

  it('gives every letter the direction the full classifier gives it', () => {
    const differences = characters.filter(
      character =>
        LETTER.test(character) &&
        cutLabelDirection(character).dir !==
          (hasStrongRightToLeft(character) ? 'rtl' : 'ltr'),
    );
    expect(differences).toEqual([]);
  });

  it('lets no character but a letter decide a direction', () => {
    const deciding = characters
      .filter(
        character =>
          !LETTER.test(character) &&
          (cutLabelDirection(`a${character}`).dir !== 'ltr' ||
            cutLabelDirection(`\u05D0${character}`).dir !== 'rtl'),
      )
      .map(character => character.codePointAt(0)!.toString(16));
    expect(deciding).toEqual([]);
  });

  it('gives a label with no letter, such as an NKo number, no direction', () => {
    expect(cutLabelDirection('\u07C1\u07C2\u07C3').dir).toBeUndefined();
  });

  it('gives letters of both directions no direction', () => {
    expect(cutLabelDirection('Report דוח').dir).toBeUndefined();
  });
});
