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

  it('lets no character but a letter decide a direction', () => {
    const deciding = characters
      .filter(
        character =>
          !LETTER.test(character) &&
          (cutTextDirection(`a${character}`).dir !== 'ltr' ||
            cutTextDirection(`\u05D0${character}`).dir !== 'rtl'),
      )
      .map(character => character.codePointAt(0)!.toString(16));
    expect(deciding).toEqual([]);
  });

  it.each(['iOS، Android', '12،5', '۝12', '١٬٢٣٤٬٥٦٧٫٨٩', '۱۲۳۴۵۶'])(
    'gives "%s" the direction ltr: an Arabic sign or digit is not a letter',
    label => {
      expect(cutTextDirection(label).dir).toBe('ltr');
    },
  );

  it('gives an Arabic word with Arabic-Indic digits the direction rtl', () => {
    expect(cutTextDirection('تقرير ٢٠٢٦').dir).toBe('rtl');
  });
});
