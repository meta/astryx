// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Field family names on Android. These tests check what the view tree sets:
 * on Android every editable text control is labelled (`accessibilityLabelledBy`) by an element that carries its whole
 * composed name (label, required word, error message and "invalid"): the field shell's visible label when the field
 * has one, else a 1 × 1 Text beside the input. That element stays in the accessibility tree (A2: a label TalkBack
 * cannot reach is not read). The value stays the input's text; on iOS nothing is added and the visible label stays
 * hidden. They do not show what TalkBack or VoiceOver read.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../../test/a11y';
import {selectingPlatform} from '../../../test/platform';
import {renderWithTheme} from '../../../test/render';
import {findByTestID, pointWithMouse, textContent} from '../../../test/tree';
import {CommandPaletteInput} from '../../CommandPalette/CommandPaletteInput';
import {DateInput} from '../../DateInput/DateInput';
import {DateRangeInput} from '../../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../../DateTimeInput/DateTimeInput';
import {NumberInput} from '../../NumberInput/NumberInput';
import {Selector} from '../../Selector/Selector';
import {TextArea} from '../../TextArea/TextArea';
import {TextInput} from '../../TextInput/TextInput';
import {TimeInput} from '../../TimeInput/TimeInput';
import {Tokenizer} from '../../Tokenizer/Tokenizer';
import {Typeahead} from '../../Typeahead/Typeahead';
import {peopleSource} from '../../Typeahead/internal/samples';
import {listTriggerRole} from '../../platform/a11yRoles';

const mounted: ReactTestRenderer[] = [];
function mount(node: React.ReactElement): ReactTestRenderer {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

const isHostInput = (node: ReactTestInstance) =>
  (node.type as unknown) === 'TextInput';
const editFields = (root: ReactTestInstance) => root.findAll(isHostInput);

/** The host element whose nativeID an input names in accessibilityLabelledBy. */
function labelTarget(
  root: ReactTestInstance,
  input: ReactTestInstance,
): ReactTestInstance {
  const id = input.props.accessibilityLabelledBy as string | undefined;
  expect(typeof id).toBe('string');
  const targets = root.findAll(
    node => typeof node.type === 'string' && node.props.nativeID === id,
  );
  expect(targets).toHaveLength(1);
  return targets[0] as ReactTestInstance;
}

/** Not hidden from accessibility by itself or an ancestor (Android reads importantForAccessibility). */
function isReachable(node: ReactTestInstance): boolean {
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    const important = at.props.importantForAccessibility;
    if (
      important === 'no-hide-descendants' ||
      (at === node && important === 'no')
    ) {
      return false;
    }
  }
  return true;
}

/** Each RN TextInput is labelled by a reachable element that carries its accessibilityLabel (as a label or as text). */
function expectLabelledByName(root: ReactTestInstance): ReactTestInstance[] {
  const inputs = editFields(root);
  expect(inputs.length).toBeGreaterThan(0);
  for (const input of inputs) {
    const target = labelTarget(root, input);
    expect(target.props.accessibilityLabel ?? textContent(target)).toBe(
      input.props.accessibilityLabel,
    );
    expect([input.props.accessibilityLabel, isReachable(target)]).toEqual([
      input.props.accessibilityLabel,
      true,
    ]);
  }
  return inputs;
}

/** The field shell's visible label Text (the one showing `words`). */
const visibleLabel = (root: ReactTestInstance, words: string) =>
  root.find(
    node =>
      (node.type as unknown) === 'Text' &&
      textContent(node) === words &&
      typeof node.props.nativeID === 'string',
  );

const none = () => undefined;

describe('Field family: the edit field is labelled by its name on Android', () => {
  it('TextInput: name = label, required, error message, invalid; value = its text; hint = description', () => {
    selectingPlatform('android', () => {
      const tree = mount(
        <TextInput
          id="name"
          label="Full name"
          value="Ada Lovelace"
          onChange={none}
          isRequired
          description="As on your passport"
          status={{type: 'error', message: 'Enter your full name'}}
        />,
      );
      const [input] = expectLabelledByName(tree.root);
      expectAccessible(input as ReactTestInstance, {
        label: 'Full name, required, Enter your full name, invalid',
        hint: 'As on your passport',
        state: {disabled: false},
      });
      expect((input as ReactTestInstance).props.value).toBe('Ada Lovelace');
    });
  });

  it('TextInput (A2): labelled by its visible label, which stays reachable and carries the composed name; no extra Text', () => {
    selectingPlatform('android', () => {
      const tree = mount(
        <TextInput
          id="name"
          label="Full name"
          value="Ada Lovelace"
          onChange={none}
          isRequired
          status={{type: 'error', message: 'Enter your full name'}}
        />,
      );
      const [input] = expectLabelledByName(tree.root);
      const label = visibleLabel(tree.root, 'Full name');
      expect((input as ReactTestInstance).props.accessibilityLabelledBy).toBe(
        label.props.nativeID,
      );
      expect(label.props.accessibilityLabel).toBe(
        'Full name, required, Enter your full name, invalid',
      );
      expect(label.props.accessibilityElementsHidden).not.toBe(true);
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            String(node.props.nativeID ?? '').startsWith('astryx-field-name'),
        ),
      ).toHaveLength(0);
    });
  });

  it('TextArea, NumberInput, Tokenizer and Typeahead point at their visible label too', () => {
    selectingPlatform('android', () => {
      const cases: Array<[React.ReactElement, string]> = [
        [<TextArea id="a" label="Notes" value="Hi" onChange={none} />, 'Notes'],
        [<NumberInput id="n" label="Qty" value={5} onChange={none} />, 'Qty'],
        [
          <Tokenizer
            id="t"
            label="Teams"
            searchSource={peopleSource}
            value={[]}
            onChange={none}
            debounceMs={0}
            presentation="popover"
          />,
          'Teams',
        ],
        [
          <Typeahead
            id="o"
            label="Owner"
            searchSource={peopleSource}
            value={null}
            onChange={none}
            debounceMs={0}
          />,
          'Owner',
        ],
      ];
      for (const [node, words] of cases) {
        const tree = mount(node);
        const [input] = expectLabelledByName(tree.root);
        expect((input as ReactTestInstance).props.accessibilityLabelledBy).toBe(
          visibleLabel(tree.root, words).props.nativeID,
        );
      }
    });
  });

  it('iOS: the visible label stays hidden from readers (the field carries the name)', () => {
    selectingPlatform('ios', () => {
      const tree = mount(
        <TextInput id="name" label="Full name" value="Ada" onChange={none} />,
      );
      const label = tree.root.find(
        node =>
          (node.type as unknown) === 'Text' &&
          textContent(node) === 'Full name',
      );
      expect(label.props).toMatchObject({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      });
    });
  });

  it('TextInput: a hidden label still names the field; a disabled one keeps its reason as the hint', () => {
    selectingPlatform('android', () => {
      const tree = mount(
        <TextInput
          id="q"
          label="Search"
          value=""
          onChange={none}
          isLabelHidden
          isDisabled
          disabledMessage="Sign in first"
        />,
      );
      const [input] = expectLabelledByName(tree.root);
      expectAccessible(input as ReactTestInstance, {
        label: 'Search',
        hint: 'Sign in first',
        state: {disabled: true},
      });
    });
  });

  it('iOS: no label relation and no hidden name (VoiceOver reads accessibilityLabel)', () => {
    selectingPlatform('ios', () => {
      const tree = mount(
        <TextInput
          id="name"
          label="Full name"
          value="Ada"
          onChange={none}
          isRequired
        />,
      );
      const [input] = editFields(tree.root);
      expect(
        (input as ReactTestInstance).props.accessibilityLabelledBy,
      ).toBeUndefined();
      expectAccessible(input as ReactTestInstance, {
        label: 'Full name, required',
      });
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.nativeID === 'string' &&
            node.props.nativeID.startsWith('astryx-field-name'),
        ),
      ).toHaveLength(0);
    });
  });

  it('TextArea, NumberInput and Tokenizer share it', () => {
    selectingPlatform('android', () => {
      const area = mount(
        <TextArea id="a" label="Notes" value="Hi" onChange={none} isRequired />,
      );
      expectAccessible(
        expectLabelledByName(area.root)[0] as ReactTestInstance,
        {label: 'Notes, required'},
      );
      const number = mount(
        <NumberInput
          id="n"
          label="Qty"
          value={5}
          onChange={none}
          status={{type: 'error', message: 'Too many'}}
        />,
      );
      const [qty] = expectLabelledByName(number.root);
      expectAccessible(qty as ReactTestInstance, {
        role: 'adjustable',
        label: 'Qty, Too many, invalid',
        value: {now: 5, text: '5'},
      });
      const tokens = mount(
        <Tokenizer
          id="t"
          label="Teams"
          searchSource={peopleSource}
          value={[]}
          onChange={none}
          debounceMs={0}
          presentation="popover"
        />,
      );
      expectAccessible(
        expectLabelledByName(tokens.root)[0] as ReactTestInstance,
        {label: 'Teams'},
      );
    });
  });

  it('date and time inputs: every segment is labelled by its own name', () => {
    selectingPlatform('android', () => {
      const date = mount(
        <DateInput
          id="d"
          label="Due"
          value="2026-03-21"
          onChange={none}
          isRequired
        />,
      );
      // The typed date field (a mouse or trackpad on the field); on touch the date field is a press control.
      pointWithMouse(date.root);
      expectAccessible(
        expectLabelledByName(date.root)[0] as ReactTestInstance,
        {role: 'adjustable', label: 'Due, required'},
      );
      const time = mount(
        <TimeInput id="t" label="Alarm" value="14:30" onChange={none} />,
      );
      expectAccessible(
        expectLabelledByName(time.root)[0] as ReactTestInstance,
        {role: 'adjustable', label: 'Alarm'},
      );
      const both = mount(
        <DateTimeInput
          id="dt"
          label="Start"
          value="2026-03-21T14:30"
          onChange={none}
        />,
      );
      pointWithMouse(both.root);
      expect(expectLabelledByName(both.root)).toHaveLength(2);
      expect(
        new Set(
          editFields(both.root).map(node => node.props.accessibilityLabelledBy),
        ).size,
      ).toBe(2);
      // DateRangeInput's trigger is a press control (no edit field): name, the range as its value, one element.
      const range = mount(
        <DateRangeInput
          id="r"
          label="Period"
          value={{start: '2026-03-02', end: '2026-03-08'}}
          onChange={none}
          isRequired
        />,
      );
      expect(editFields(range.root)).toHaveLength(0);
      const trigger = range.root.find(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'button' &&
          node.props.accessibilityLabel === 'Period, required',
      );
      expect(typeof trigger.props.accessibilityValue?.text).toBe('string');
    });
  });

  it('Typeahead and the command palette query share it', () => {
    selectingPlatform('android', () => {
      const typeahead = mount(
        <Typeahead
          id="o"
          label="Owner"
          searchSource={peopleSource}
          value={null}
          onChange={none}
          debounceMs={0}
          isRequired
        />,
      );
      expectAccessible(
        expectLabelledByName(typeahead.root)[0] as ReactTestInstance,
        {label: 'Owner, required'},
      );
      const palette = mount(<CommandPaletteInput id="c" />);
      expectAccessible(
        expectLabelledByName(palette.root)[0] as ReactTestInstance,
        {label: 'Search commands'},
      );
    });
  });

  it('Selector: a press trigger (not an edit field) keeps name, value and state in one element', () => {
    selectingPlatform('android', () => {
      const tree = mount(
        <Selector
          id="f"
          label="Fruit"
          options={[
            {value: 'apple', label: 'Apple'},
            {value: 'pear', label: 'Pear'},
          ]}
          value="apple"
          onChange={none}
          isRequired
          status={{type: 'error', message: 'Pick a ripe one'}}
        />,
      );
      const trigger = tree.root.find(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === listTriggerRole(),
      );
      expectAccessible(trigger, {
        role: listTriggerRole(),
        label: 'Fruit, required, Pick a ripe one, invalid',
        value: {text: 'Apple'},
        state: {expanded: false},
      });
      expect(editFields(tree.root)).toHaveLength(0);
      expect(findByTestID(tree.root, 'f')).toBeTruthy();
    });
  });
});
