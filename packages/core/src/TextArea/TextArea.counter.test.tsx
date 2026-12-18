// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TextArea.counter.test.tsx
 * @input TextArea with and without `maxLength`, a spy for its announcements
 *   and its character counting
 * @output Tests that the counter announces only when an edit lands in a new
 *   zone, and that a field without `maxLength` counts nothing
 * @position Colocated with TextArea.test.tsx; separate because it replaces
 *   the announcer and the character counter with spies
 */

import {useState} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as AnnounceModule from '../hooks/useAnnounce';
import type * as CharactersModule from '../utils/characters';

const announce = vi.fn();
const countCharacters = vi.fn();

vi.mock('../hooks/useAnnounce', async importOriginal => ({
  ...(await importOriginal<typeof AnnounceModule>()),
  useAnnounce: () => announce,
}));

vi.mock('../utils/characters', async importOriginal => {
  const original = await importOriginal<typeof CharactersModule>();
  return {
    ...original,
    characterCount: (value: string) => {
      countCharacters(value);
      return original.characterCount(value);
    },
  };
});

const {TextArea} = await import('./TextArea');

afterEach(() => {
  announce.mockClear();
  countCharacters.mockClear();
});

function Counted({initial, maxLength}: {initial: string; maxLength?: number}) {
  const [value, setValue] = useState(initial);
  return (
    <TextArea
      label="Notes"
      value={value}
      onChange={setValue}
      maxLength={maxLength}
    />
  );
}

describe('TextArea counter announcements', () => {
  it('announces the near zone once, however many edits land in it', async () => {
    const user = userEvent.setup();
    render(<Counted initial={'x'.repeat(38)} maxLength={50} />);
    const textarea = screen.getByRole('textbox');
    await user.type(textarea, 'x');
    expect(announce).not.toHaveBeenCalled();
    await user.type(textarea, 'xxx');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('10 characters remaining');
  });

  it('announces the over zone once and assertively', async () => {
    const user = userEvent.setup();
    render(<Counted initial={'x'.repeat(50)} maxLength={50} />);
    await user.type(screen.getByRole('textbox'), 'xx');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(
      '1 character over the limit',
      'assertive',
    );
  });

  it('announces nothing when an edit moves back under, and again on the next entry', async () => {
    const user = userEvent.setup();
    render(<Counted initial={'x'.repeat(39)} maxLength={50} />);
    const textarea = screen.getByRole('textbox');
    await user.type(textarea, 'x');
    expect(announce).toHaveBeenCalledTimes(1);
    await user.type(textarea, '{Backspace}{Backspace}');
    expect(announce).toHaveBeenCalledTimes(1);
    await user.type(textarea, 'xx');
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith('10 characters remaining');
  });

  it('announces the zone of the first edit after mount, even when the mounted value was already there', async () => {
    const user = userEvent.setup();
    render(<Counted initial={'x'.repeat(46)} maxLength={50} />);
    expect(announce).not.toHaveBeenCalled();
    await user.type(screen.getByRole('textbox'), 'x');
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('3 characters remaining');
  });
});

describe('TextArea counting cost', () => {
  it('counts no characters without maxLength', async () => {
    const user = userEvent.setup();
    render(<Counted initial="Hello" />);
    await user.type(screen.getByRole('textbox'), ' world');
    expect(countCharacters).not.toHaveBeenCalled();
    expect(announce).not.toHaveBeenCalled();
  });

  it('counts each edit with maxLength', async () => {
    const user = userEvent.setup();
    render(<Counted initial="Hello" maxLength={50} />);
    countCharacters.mockClear();
    await user.type(screen.getByRole('textbox'), '!');
    expect(countCharacters).toHaveBeenCalledWith('Hello!');
  });
});
