// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SelectableCardLabelField.test.tsx
 * @input Uses SelectableCard, SelectableCardGroup, TextInput, Testing Library
 * @output Tests a member whose labelField input takes its label's place
 * @position The input is named by the card's label, picks the card when it
 * is focused or typed in, and is reachable by Tab only while the card is
 * picked; the card's control is described by what was typed.
 */

import {useState} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent, act} from '@testing-library/react';
import {SelectableCard} from './SelectableCard';
import {SelectableCardGroup} from '../SelectableCardGroup/SelectableCardGroup';
import {TextArea} from '../TextArea/TextArea';
import {TextInput} from '../TextInput/TextInput';

function Choice({
  initial = null,
  isDisabled,
  onChange,
}: {
  initial?: string | null;
  isDisabled?: boolean;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState<string | null>(initial);
  const [other, setOther] = useState('');
  return (
    <form data-testid="form">
      <SelectableCardGroup
        label="Queue"
        htmlName="queue"
        value={value}
        onChange={v => {
          setValue(v);
          onChange?.(v);
        }}>
        <SelectableCard value="kafka" label="Kafka">
          Kafka
        </SelectableCard>
        <SelectableCard
          value="other"
          label="Something else"
          isDisabled={isDisabled}
          labelField={
            <TextInput
              label="Something else"
              htmlName="queueOther"
              value={other}
              onChange={setOther}
            />
          }
        />
      </SelectableCardGroup>
    </form>
  );
}

const field = () => screen.getByRole('textbox', {name: 'Something else'});
const control = () => screen.getByRole('radio', {name: 'Something else'});

describe('SelectableCard labelField (FR7, spec:AST-144 FR7–FR12)', () => {
  it('names the input by the card label, shows it as the placeholder, and renders no Field label', () => {
    render(<Choice />);
    expect(field()).toHaveAttribute('placeholder', 'Something else');
    expect(
      screen.queryByText('Something else', {selector: 'label'}),
    ).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
  });

  it('is out of the Tab order until its card is picked, and focusing it picks the card', () => {
    const onChange = vi.fn();
    render(<Choice initial="kafka" onChange={onChange} />);
    expect(field().tabIndex).toBe(-1);
    act(() => {
      field().focus();
    });
    expect(onChange).toHaveBeenLastCalledWith('other');
    expect(control()).toBeChecked();
    expect(field().tabIndex).not.toBe(-1);
  });

  it('typing picks the card and describes its control by the text; both submit', () => {
    const onChange = vi.fn();
    render(<Choice initial="kafka" onChange={onChange} />);
    fireEvent.keyDown(field(), {key: 'U'});
    fireEvent.input(field(), {target: {value: 'Use Pulsar'}});
    expect(onChange).toHaveBeenLastCalledWith('other');
    expect(control()).toHaveAccessibleDescription('Use Pulsar');
    const data = new FormData(screen.getByTestId<HTMLFormElement>('form'));
    expect(data.get('queue')).toBe('other');
    expect(data.get('queueOther')).toBe('Use Pulsar');
  });

  it('a password field never describes the control by its text', () => {
    render(
      <SelectableCard
        label="Passcode"
        isSelected
        onChange={() => {}}
        labelField={
          <TextInput
            label="Passcode"
            type="password"
            value="hunter2"
            onChange={() => {}}
          />
        }
      />,
    );
    expect(
      screen.getByRole('checkbox', {name: 'Passcode'}),
    ).toHaveAccessibleDescription('');
  });

  it('an empty field leaves the control with no description', () => {
    render(<Choice initial="other" />);
    expect(control()).toHaveAccessibleDescription('');
  });

  it('a click in the input never toggles the card, and ArrowUp at the start returns to the control', () => {
    const onChange = vi.fn();
    render(<Choice initial="other" onChange={onChange} />);
    fireEvent.click(field());
    expect(onChange).not.toHaveBeenCalled();
    act(() => {
      field().focus();
    });
    fireEvent.keyDown(field(), {key: 'ArrowUp'});
    expect(document.activeElement).toBe(control());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a printable character on the control moves focus into the input', () => {
    render(<Choice initial="other" />);
    act(() => {
      control().focus();
    });
    fireEvent.keyDown(control(), {key: 'p'});
    expect(document.activeElement).toBe(field());
  });

  it('a disabled card has a disabled input that stays focusable, picks nothing and submits nothing', () => {
    const onChange = vi.fn();
    render(<Choice initial="kafka" isDisabled onChange={onChange} />);
    expect(field()).toHaveAttribute('aria-disabled', 'true');
    act(() => {
      field().focus();
    });
    expect(onChange).not.toHaveBeenCalled();
    const data = new FormData(screen.getByTestId<HTMLFormElement>('form'));
    expect(data.get('queueOther')).toBeNull();
  });

  it('takes a TextArea too: named by the card label, with no counter, and picking on focus', () => {
    const onChange = vi.fn();
    render(
      <SelectableCard
        label="Details"
        isSelected={false}
        onChange={onChange}
        labelField={
          <TextArea
            label="Details"
            value=""
            onChange={() => {}}
            maxLength={40}
          />
        }
      />,
    );
    const area = screen.getByRole('textbox', {name: 'Details'});
    expect(area).toHaveAttribute('placeholder', 'Details');
    expect(area.tabIndex).toBe(-1);
    expect(screen.queryByText(/40/)).toBeNull();
    act(() => {
      area.focus();
    });
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("keeps the card label in the input's name beside a caller aria-labelledby, chains a caller onInput, and ↑ returns from an empty email field", () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(
      <>
        <span id="hint">Hint</span>
        <SelectableCard
          label="Other address"
          isSelected
          onChange={onChange}
          labelField={
            <TextInput
              label="Other address"
              type="email"
              value=""
              onChange={() => {}}
              aria-labelledby="hint"
              onInput={onInput}
            />
          }
        />
      </>,
    );
    const input = screen.getByRole('textbox', {name: 'Other address Hint'});
    fireEvent.input(input, {target: {value: 'a@b.c'}});
    expect(onInput).toHaveBeenCalledTimes(1);
    act(() => {
      input.focus();
    });
    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(document.activeElement).toBe(
      screen.getByRole('checkbox', {name: 'Other address'}),
    );
  });

  it('↑ leaves an email field only while it is empty, since an email field reports no caret', () => {
    function Address({value}: {value: string}) {
      return (
        <SelectableCard
          label="Other address"
          isSelected
          onChange={() => {}}
          labelField={
            <TextInput
              label="Other address"
              type="email"
              value={value}
              onChange={() => {}}
            />
          }
        />
      );
    }
    const {rerender} = render(<Address value="a@b.c" />);
    const input = screen.getByRole('textbox', {name: 'Other address'});
    act(() => {
      input.focus();
    });
    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(document.activeElement).toBe(input);
    rerender(<Address value="" />);
    fireEvent.keyDown(input, {key: 'ArrowUp'});
    expect(document.activeElement).toBe(
      screen.getByRole('checkbox', {name: 'Other address'}),
    );
  });

  it('a TextArea over its maxLength inside a labelField is not marked invalid and has no counter', () => {
    render(
      <SelectableCard
        label="Details"
        isSelected
        onChange={() => {}}
        labelField={
          <TextArea
            label="Details"
            value="too long"
            onChange={() => {}}
            maxLength={3}
          />
        }
      />,
    );
    const area = screen.getByRole('textbox', {name: 'Details'});
    expect(area).not.toHaveAttribute('aria-invalid');
    expect(area).not.toHaveAttribute('aria-describedby');
  });

  it('warns when a wrapper passes a status to the field it renders', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function NoteField() {
      return (
        <TextArea
          label="Note"
          value=""
          onChange={() => {}}
          status={{type: 'warning', message: 'Check'}}
        />
      );
    }
    render(
      <SelectableCard
        label="Note"
        isSelected
        onChange={() => {}}
        labelField={<NoteField />}
      />,
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('status is ignored inside a labelField'),
    );
    warn.mockRestore();
  });

  it("keeps a caller's id and onInputCapture on the field, and describes the control by a wrapper field's text", () => {
    const onInputCapture = vi.fn();
    function OtherField() {
      const [text, setText] = useState('');
      return (
        <TextInput
          id="other-queue"
          label="Note"
          value={text}
          onChange={setText}
          onInputCapture={onInputCapture}
        />
      );
    }
    render(
      <SelectableCard
        label="Note"
        isSelected
        onChange={() => {}}
        labelField={<OtherField />}
      />,
    );
    const input = screen.getByRole('textbox', {name: 'Note'});
    expect(input.id).toBe('other-queue');
    fireEvent.input(input, {target: {value: 'Pulsar'}});
    expect(onInputCapture).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('checkbox', {name: 'Note'}),
    ).toHaveAccessibleDescription('Pulsar');
  });

  it('ignores the input status inside a labelField and warns once in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <SelectableCard
        label="Note"
        isSelected
        onChange={() => {}}
        labelField={
          <TextInput
            label="Note"
            value=""
            onChange={() => {}}
            status={{type: 'error', message: 'Required'}}
          />
        }
      />,
    );
    const input = screen.getByRole('textbox', {name: 'Note'});
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('Required')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('status is ignored inside a labelField'),
    );
    warn.mockRestore();
  });

  it('warns for an explicit statusVariant="attached" inside a labelField', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <SelectableCard
        label="Note"
        isSelected
        onChange={() => {}}
        labelField={
          <TextInput
            label="Note"
            value=""
            onChange={() => {}}
            statusVariant="attached"
          />
        }
      />,
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('statusVariant is ignored inside a labelField'),
    );
    warn.mockRestore();
  });

  it('a description inside a labelField leaves no reference to an element that is not there', () => {
    render(
      <SelectableCard
        label="Note"
        isSelected
        onChange={() => {}}
        labelField={
          <TextInput
            label="Note"
            description="Shown in the queue list"
            value=""
            onChange={() => {}}
          />
        }
      />,
    );
    const input = screen.getByRole('textbox', {name: 'Note'});
    const ids = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean);
    for (const id of ids) {
      expect(document.getElementById(id)).not.toBeNull();
    }
  });
});
