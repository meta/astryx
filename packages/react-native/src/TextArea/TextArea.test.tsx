// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TextArea. These tests check what the view tree sets (RN TextInput props, counter, names, hints, announcement calls)
 * and the InputHandle, not what VoiceOver or TalkBack read, what a keyboard shows or what a device draws.
 * Jest resolves `./TextArea` to the iOS view; the Android view is loaded with Platform mocked (section 8.1 item 6).
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  changeText,
  findByTestID,
  findByText,
  isIconGlyph,
  queryByTestID,
} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {FormInteractionContext} from '../internal/interaction';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {TextArea} from './TextArea';
import {TextArea as IOSTextArea} from './TextArea.ios';
import {TEXT_AREA_CONTRACT} from './TextArea.contract';
import {examples} from './TextArea.examples';
import {characterCount} from './TextArea.shared';
import {textAreaRowsHeight} from './TextArea.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderArea(
  node: React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  return {tree, input: findByTestID(tree.root, 'a'), a: a as Astryx};
}

const base = {label: 'Notes', value: '', onChange: () => undefined};

describe('TextArea', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: 3 rows, md, attached by default; touch-keyboard props are platform props; spell check defaults on', () => {
    expect(TEXT_AREA_CONTRACT.core.rows?.default).toBe(3);
    expect(TEXT_AREA_CONTRACT.core.size?.default).toBe('md');
    expect(TEXT_AREA_CONTRACT.platforms.ios).toEqual(
      expect.arrayContaining([
        'enterKeyHint',
        'inputMode',
        'autoCapitalize',
        'hasAutoCorrect',
        'hasSpellCheck',
      ]),
    );
    const {input} = renderArea(<TextArea id="a" {...base} />);
    expect(input.props.multiline).toBe(true);
    expect(input.props.spellCheck).toBe(true);
    expect(input.props.numberOfLines).toBe(3);
  });

  it('rows set the height: rows × the body line height at the current text size', () => {
    const {input, a} = renderArea(<TextArea id="a" {...base} rows={5} />, {
      textScale: 1.3,
    });
    expect(flattenedStyle(input).minHeight).toBe(textAreaRowsHeight(a, 5));
    expect(textAreaRowsHeight(a, 5)).toBeGreaterThan(textAreaRowsHeight(a, 2));
  });

  it('typing calls onChange with the text and marks the form interacted; read-only and disabled do not edit', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const {input} = renderArea(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <TextArea id="a" label="Notes" value="" onChange={onChange} />
      </FormInteractionContext.Provider>,
    );
    changeText(input, 'Hello');
    expect(onChange).toHaveBeenCalledWith('Hello');
    expect(markInteracted).toHaveBeenCalled();
    expect(
      renderArea(<TextArea id="a" {...base} isReadOnly />).input.props.editable,
    ).toBe(false);
    const disabled = renderArea(
      <TextArea id="a" {...base} isDisabled disabledMessage="Closed" />,
    );
    expect(disabled.input.props.editable).toBe(false);
    expectAccessible(disabled.input, {state: {disabled: true}, hint: 'Closed'});
    expect(flattenedStyle(disabled.input).color).toBe(
      disabled.a.tokens.color.textDisabled,
    );
  });

  it('maxLength: a count/max counter that never stops typing; past the limit it turns red with a warning icon', () => {
    const under = renderArea(
      <TextArea id="a" {...base} value="hello" maxLength={10} />,
    );
    const counter = findByText(under.tree.root, '5/10');
    expect(
      under.tree.root.find(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === '5 characters remaining',
      ),
    ).toBeTruthy();
    expect(flattenedStyle(counter).color).toBe(
      under.a.tokens.color.textSecondary,
    );
    expect(under.input.props.maxLength).toBeUndefined();
    const over = renderArea(
      <TextArea id="a" {...base} value="hello world!" maxLength={10} />,
    );
    expect(flattenedStyle(findByText(over.tree.root, '12/10')).color).toBe(
      over.a.tokens.color.textError,
    );
    expect(
      over.tree.root.find(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === '2 characters over the limit',
      ),
    ).toBeTruthy();
    expect(over.tree.root.findAll(node => isIconGlyph(node))).toHaveLength(1);
  });

  it('counts user-perceived characters (an emoji sequence is one)', () => {
    expect(characterCount('abc')).toBe(3);
    expect(characterCount('👍🏽')).toBe(
      Intl && 'Segmenter' in Intl ? 1 : Array.from('👍🏽').length,
    );
  });

  it('announces the count once when it passes maxLength, and a status once when it appears', () => {
    const tree = renderWithTheme(
      <TextArea {...base} value="1234" maxLength={5} />,
    );
    act(() =>
      tree.update(
        themedElement(<TextArea {...base} value="123456" maxLength={5} />),
      ),
    );
    act(() =>
      tree.update(
        themedElement(
          <TextArea
            {...base}
            value="123456"
            maxLength={5}
            status={{type: 'error', message: 'Too long'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      '1 character over the limit',
      'Too long',
    ]);
  });

  it('Android view: the touch-keyboard props reach the RN field (Platform mocked, isolated registry)', () => {
    jest.isolateModules(() => {
      jest.doMock('react-native/Libraries/Utilities/Platform', () => {
        const actual = jest.requireActual(
          'react-native/Libraries/Utilities/Platform',
        );
        return {
          ...actual,
          __esModule: true,
          default: {
            ...actual.default,
            OS: 'android',
            select: (map: Record<string, unknown>) =>
              map.android ?? map.default,
          },
        };
      });
      const ReactIsolated = require('react') as typeof React;
      const {TextArea: AndroidTextArea} =
        require('./TextArea.android') as typeof import('./TextArea.android');
      const {renderWithTheme: render} =
        require('../../test/render') as typeof import('../../test/render');
      const {act: isolatedAct} =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const tree = render(
        ReactIsolated.createElement(AndroidTextArea, {
          id: 'a',
          label: 'x',
          value: '',
          onChange: () => undefined,
          enterKeyHint: 'send',
          autoCapitalize: 'none',
          hasSpellCheck: false,
        }),
      );
      const input = tree.root.find(
        node => node.props.testID === 'a' && typeof node.type === 'string',
      );
      expect(input.props).toMatchObject({
        enterKeyHint: 'send',
        autoCapitalize: 'none',
        spellCheck: false,
      });
      isolatedAct(() => tree.unmount());
    });
    jest.dontMock('react-native/Libraries/Utilities/Platform');
  });

  it('iOS view: the touch-keyboard props reach the RN field', () => {
    const {input} = renderArea(
      <IOSTextArea
        id="a"
        {...base}
        enterKeyHint="done"
        inputMode="url"
        hasAutoCorrect={false}
      />,
    );
    expect(input.props).toMatchObject({
      enterKeyHint: 'done',
      inputMode: 'url',
      autoCorrect: false,
    });
  });

  it('onFocus and onBlur (core’s names, no event argument) follow the field’s focus from any source', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const {input} = renderArea(
      <TextArea id="a" {...base} onFocus={onFocus} onBlur={onBlur} />,
    );
    act(() => input.props.onFocus({nativeEvent: {}}));
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledWith();
    expect(onBlur).not.toHaveBeenCalled();
    act(() => input.props.onBlur({nativeEvent: {}}));
    expect(onBlur).toHaveBeenCalledWith();
    expect(TEXT_AREA_CONTRACT.core.onFocus).toEqual({
      kind: 'fn',
      required: false,
    });
    expect(TEXT_AREA_CONTRACT.webOnly).not.toContain('onFocus');
    expect(TEXT_AREA_CONTRACT.typeOverrides).toEqual(
      expect.arrayContaining(['onFocus', 'onBlur']),
    );
  });

  it('ref: the InputHandle only', () => {
    const ref = React.createRef<InputHandle>();
    renderArea(<TextArea id="a" ref={ref} {...base} />);
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides it and the field', () => {
    expect(renderArea(<TextArea id="a" {...base} />).input.props.nativeID).toBe(
      'a',
    );
    const hidden = renderArea(<TextArea id="a" {...base} isHidden />);
    expect(flattenedStyle(hidden.input).display).toBe('none');
    expect(hidden.input.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one element with the composed name and hint; error adds the message and "invalid"', () => {
    const {input, tree} = renderArea(
      <TextArea
        id="a"
        {...base}
        isRequired
        description="Steps help"
        status={{type: 'error', message: 'Required field'}}
      />,
    );
    expectAccessible(input, {
      label: 'Notes, required, Required field, invalid',
      hint: 'Steps help',
    });
    expect(
      findByText(tree.root, 'Notes').props.accessibilityElementsHidden,
    ).toBe(true);
    expectSingleFocusable(renderWithTheme(<TextArea {...base} />).root);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // minHeight is rows × the body line height, which both test themes happen to share (24 dp at 16 px).
    expectTwoThemes(
      <TextArea id="a" {...base} value="Words" />,
      root => [findByTestID(root, 'a')],
      {allowEqual: ['minHeight']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TextArea id="a" {...base} />);
    });
    expect(queryByTestID(tree!.root, 'a')).toBeTruthy();
  });
});
