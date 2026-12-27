// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerInput. These tests check what the view tree sets (TextInput props, draft routing, submit, focus report,
 * InputHandle), not what VoiceOver or TalkBack read or what a device's keyboard does.
 */
import React from 'react';
import {TextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {changeText, findByTestID} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {
  InputGroupContext,
  type InputGroupValue,
} from '../InputGroup/internal/context';
import {textAreaRowsHeight} from '../TextArea/TextArea.styles';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatComposer} from './ChatComposer';
import {ChatComposerCapsule} from './ChatComposerCapsule';
import {ChatComposerInput} from './ChatComposerInput';
import {CHAT_COMPOSER_INPUT_CONTRACT} from './ChatComposerInput.contract';
import {examples} from './ChatComposerInput.examples';
import {
  ChatComposerContext,
  type ChatComposerContextValue,
} from './internal/context';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}
const input = (root: renderer.ReactTestInstance) => root.findByType(TextInput);
const submit = (root: renderer.ReactTestInstance) =>
  act(() => input(root).props.onSubmitEditing());

function composer(
  over: Partial<ChatComposerContextValue>,
): ChatComposerContextValue {
  return {
    value: '',
    onChange: () => undefined,
    onSubmit: () => undefined,
    onStop: undefined,
    canSend: true,
    isDisabled: false,
    isStopShown: false,
    placeholder: undefined,
    density: 'balanced',
    inputControlRef: {current: null},
    ...over,
  };
}

describe('ChatComposerInput', () => {
  it("QA-5: an empty draft is one row tall, so a value cleared from code (a send) does not keep the sent text's height", () => {
    let a: Astryx | undefined;
    const long = renderWithTheme(
      <>
        <ChatComposerInput value={'x'.repeat(400)} onChange={() => undefined} />
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expect(flattenedStyle(input(long.root)).height).toBeUndefined();
    const empty = renderWithTheme(
      <ChatComposerInput value="" onChange={() => undefined} />,
    );
    expect(flattenedStyle(input(empty.root)).height).toBe(
      textAreaRowsHeight(a!, 1),
    );
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc, web-only names with reasons, InputHandle on the control', () => {
    expect(Object.keys(CHAT_COMPOSER_INPUT_CONTRACT.core)).toEqual([
      'value',
      'onChange',
      'placeholder',
      'maxRows',
      'label',
      'isDisabled',
      'onSubmit',
      'enterKeyHint',
    ]);
    expect(CHAT_COMPOSER_INPUT_CONTRACT.core.maxRows?.default).toBe(8);
    expect(CHAT_COMPOSER_INPUT_CONTRACT.core.enterKeyHint?.default).toBe(
      'send',
    );
    expect(CHAT_COMPOSER_INPUT_CONTRACT.webOnly).toEqual([
      'handleRef',
      'triggers',
      'debounceMs',
      'hasHistory',
      'onPaste',
      'pasteAsToken',
      'onFiles',
      'onKeyDown',
    ]);
    expect(CHAT_COMPOSER_INPUT_CONTRACT.baseTarget).toBe('control');
  });

  it('a multi-line TextInput named "Message input" with core’s placeholder; Return submits with the Send key', () => {
    const tree = renderWithTheme(<ChatComposerInput id="i" />);
    const field = findByTestID(tree.root, 'i');
    expect(field.type).toBe('TextInput');
    expectAccessible(field, {label: 'Message input', state: {disabled: false}});
    expect(field.props).toMatchObject({
      multiline: true,
      placeholder: 'Type a message...',
      enterKeyHint: 'send',
      submitBehavior: 'submit',
    });
    const newline = renderWithTheme(<ChatComposerInput enterKeyHint="enter" />);
    expect(input(newline.root).props.submitBehavior).toBe('newline');
  });

  it('grows from one row to maxRows (TextArea’s row height), then scrolls', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <ChatComposerInput maxRows={3} />
        <Probe onValue={v => (a = v)} />
      </>,
    );
    const style = flattenedStyle(input(tree.root));
    expect(style.minHeight).toBe(textAreaRowsHeight(a!, 1));
    expect(style.maxHeight).toBe(textAreaRowsHeight(a!, 3));
  });

  it('controlled: onChange(text) and onSubmit(value); empty drafts do not submit', () => {
    const changes: string[] = [];
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposerInput
        value="hello"
        onChange={t => changes.push(t)}
        onSubmit={v => submits.push(v)}
      />,
    );
    changeText(input(tree.root), 'hello!');
    expect(changes).toEqual(['hello!']);
    submit(tree.root);
    expect(submits).toEqual(['hello']);
    const empty = renderWithTheme(
      <ChatComposerInput
        value="  "
        onChange={() => undefined}
        onSubmit={v => submits.push(v)}
      />,
    );
    submit(empty.root);
    expect(submits).toEqual(['hello']);
  });

  it('uncontrolled standalone: keeps its own draft and clears it after submit', () => {
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposerInput onSubmit={v => submits.push(v)} />,
    );
    changeText(input(tree.root), 'draft');
    expect(input(tree.root).props.value).toBe('draft');
    submit(tree.root);
    expect(submits).toEqual(['draft']);
    expect(input(tree.root).props.value).toBe('');
  });

  it('Android hardware Enter: the two onSubmitEditing of one key press (key down + key up) send once; Enter after typing sends again', () => {
    // React Native's editor-action listener submits on both key down and key up of a hardware Enter, before a render.
    const enter = (root: renderer.ReactTestInstance) =>
      act(() => {
        input(root).props.onSubmitEditing();
        input(root).props.onSubmitEditing();
      });
    const submits: string[] = [];
    function Kept(): React.JSX.Element {
      const [value, setValue] = React.useState('hello');
      return (
        <ChatComposerInput
          value={value}
          onChange={setValue}
          onSubmit={v => submits.push(v)}
        />
      );
    }
    const kept = renderWithTheme(<Kept />);
    enter(kept.root);
    expect(submits).toEqual(['hello']);
    changeText(input(kept.root), 'hello again');
    enter(kept.root);
    expect(submits).toEqual(['hello', 'hello again']);

    const sent: string[] = [];
    const tree = renderWithTheme(<ChatComposer onSubmit={v => sent.push(v)} />);
    changeText(input(tree.root), 'Hi');
    enter(tree.root);
    expect(sent).toEqual(['Hi']);
    expect(input(tree.root).props.value).toBe('');
    changeText(input(tree.root), 'Hi 2');
    enter(tree.root);
    expect(sent).toEqual(['Hi', 'Hi 2']);
  });

  describe('Android hardware Enter with a render committed between key down and key up', () => {
    // A slower frame (3-button navigation on the emulator) lets React commit the send's render (the cleared
    // draft) between the key-down and key-up editor actions. The key up carries the field's native text, still the sent
    // text until the clear reaches the native view: it must neither send again nor put the text back in the field.
    const ev = (text: string) => ({nativeEvent: {text}});
    const editorAction = (root: renderer.ReactTestInstance, text: string) =>
      act(() => input(root).props.onSubmitEditing(ev(text)));
    const layouts: ReadonlyArray<
      [string, (onSubmit: (v: string) => void) => React.JSX.Element]
    > = [
      ['ChatComposer', onSubmit => <ChatComposer onSubmit={onSubmit} />],
      [
        'ChatComposerCapsule',
        onSubmit => <ChatComposerCapsule onSubmit={onSubmit} />,
      ],
      [
        'ChatComposerInput',
        onSubmit => <ChatComposerInput onSubmit={onSubmit} />,
      ],
    ];

    it.each(layouts)(
      '%s uncontrolled: one send per Enter; Enter after typing (even the same text) sends again',
      (_name, make) => {
        const sent: string[] = [];
        const tree = renderWithTheme(make(v => sent.push(v)));
        changeText(input(tree.root), 'k7');
        editorAction(tree.root, 'k7'); // key down: sends, the cleared draft renders
        expect(input(tree.root).props.value).toBe('');
        editorAction(tree.root, 'k7'); // key up after that render, with the field's native text
        expect(sent).toEqual(['k7']);
        expect(input(tree.root).props.value).toBe('');
        changeText(input(tree.root), 'k8');
        editorAction(tree.root, 'k8');
        editorAction(tree.root, 'k8');
        expect(sent).toEqual(['k7', 'k8']);
        changeText(input(tree.root), 'k8');
        editorAction(tree.root, 'k8');
        editorAction(tree.root, 'k8');
        expect(sent).toEqual(['k7', 'k8', 'k8']);
        expect(input(tree.root).props.value).toBe('');
      },
    );

    it('controlled (an app that sends the submitted text and clears its draft): one send per Enter, the draft stays clear', () => {
      for (const kind of ['stacked', 'capsule', 'input'] as const) {
        const sent: string[] = [];
        const changes: string[] = [];
        let setDraft: (v: string) => void = () => undefined;
        function App(): React.JSX.Element {
          const [value, setValue] = React.useState('');
          setDraft = setValue;
          const onChange = (v: string) => {
            changes.push(v);
            setValue(v);
          };
          const onSubmit = (v: string) => {
            sent.push(v);
            setValue('');
          };
          if (kind === 'stacked') {
            return (
              <ChatComposer
                value={value}
                onChange={onChange}
                onSubmit={onSubmit}
              />
            );
          }
          if (kind === 'capsule') {
            return (
              <ChatComposerCapsule
                value={value}
                onChange={onChange}
                onSubmit={onSubmit}
              />
            );
          }
          return (
            <ChatComposerInput
              value={value}
              onChange={onChange}
              onSubmit={onSubmit}
            />
          );
        }
        const tree = renderWithTheme(<App />);
        for (let i = 1; i <= 10; i++) {
          changeText(input(tree.root), `k${i}`);
          editorAction(tree.root, `k${i}`);
          editorAction(tree.root, `k${i}`);
        }
        expect(sent).toEqual([
          'k1',
          'k2',
          'k3',
          'k4',
          'k5',
          'k6',
          'k7',
          'k8',
          'k9',
          'k10',
        ]);
        expect(changes).toEqual([
          'k1',
          'k2',
          'k3',
          'k4',
          'k5',
          'k6',
          'k7',
          'k8',
          'k9',
          'k10',
        ]);
        expect(input(tree.root).props.value).toBe('');
        // The app restores the sent text (a failed send): a later Enter sends it again.
        act(() => setDraft('k10'));
        editorAction(tree.root, 'k10');
        expect(sent[sent.length - 1]).toBe('k10');
        expect(sent).toHaveLength(11);
      }
    });
  });

  it('after a send, Enter sends the kept draft again once the composer can send again (a stopped stream)', () => {
    const sent: string[] = [];
    let setStop: (stop: boolean) => void = () => undefined;
    function Streaming(): React.JSX.Element {
      const [isStopShown, stop] = React.useState(false);
      setStop = stop;
      return (
        <ChatComposer
          value="draft"
          onChange={() => undefined}
          isStopShown={isStopShown}
          onSubmit={v => {
            sent.push(v);
            stop(true);
          }}
          onStop={() => stop(false)}
        />
      );
    }
    const tree = renderWithTheme(<Streaming />);
    submit(tree.root);
    expect(sent).toEqual(['draft']);
    act(() => setStop(false));
    submit(tree.root);
    expect(sent).toEqual(['draft', 'draft']);
  });

  describe('a fast Return sends the latest draft (the keystroke React has not rendered yet)', () => {
    // On a device, the last keystroke's onChangeText and Return's onSubmitEditing reach JavaScript before React renders
    // that keystroke: typing "m1\n" fast sent "m", and a one-character message never sent. Each case grabs the TextInput
    // once and runs the keystroke and the Return in one act(), so the handlers are the previous render's.
    type Event = {nativeEvent: {text: string}} | undefined;
    const fast = (
      field: renderer.ReactTestInstance,
      steps: ReadonlyArray<['type', string] | ['return', Event]>,
    ) =>
      act(() => {
        for (const [kind, arg] of steps) {
          if (kind === 'type') {
            field.props.onChangeText(arg);
          } else {
            field.props.onSubmitEditing(arg);
          }
        }
      });
    const ev = (text: string) => ({nativeEvent: {text}});
    const layouts: ReadonlyArray<
      [string, (onSubmit: (v: string) => void) => React.JSX.Element]
    > = [
      ['ChatComposer', onSubmit => <ChatComposer onSubmit={onSubmit} />],
      [
        'ChatComposerCapsule',
        onSubmit => <ChatComposerCapsule onSubmit={onSubmit} />,
      ],
      [
        'ChatComposerInput',
        onSubmit => <ChatComposerInput onSubmit={onSubmit} />,
      ],
    ];

    it.each(layouts)(
      '%s uncontrolled: "m" rendered, then "m1" + Return in one act sends "m1" and clears',
      (_name, make) => {
        const sent: string[] = [];
        const tree = renderWithTheme(make(v => sent.push(v)));
        const field = input(tree.root);
        changeText(field, 'm');
        fast(field, [
          ['type', 'm1'],
          ['return', ev('m1')],
        ]);
        expect(sent).toEqual(['m1']);
        expect(input(tree.root).props.value).toBe('');
      },
    );

    it.each(layouts)(
      '%s uncontrolled: a one-character message ("k" + Return in one act) sends',
      (_name, make) => {
        const sent: string[] = [];
        const tree = renderWithTheme(make(v => sent.push(v)));
        const field = input(tree.root);
        fast(field, [
          ['type', 'k'],
          ['return', ev('k')],
        ]);
        expect(sent).toEqual(['k']);
        expect(input(tree.root).props.value).toBe('');
        // Without the event's text too: the keystroke alone carries the draft.
        fast(input(tree.root), [
          ['type', 'j'],
          ['return', undefined],
        ]);
        expect(sent).toEqual(['k', 'j']);
      },
    );

    it.each(layouts)(
      '%s uncontrolled: the whole batch ("m", "m1", Return) in one act with no render between sends "m1"',
      (_name, make) => {
        const sent: string[] = [];
        const tree = renderWithTheme(make(v => sent.push(v)));
        fast(input(tree.root), [
          ['type', 'm'],
          ['type', 'm1'],
          ['return', ev('m1')],
        ]);
        expect(sent).toEqual(['m1']);
        expect(input(tree.root).props.value).toBe('');
      },
    );

    it.each(layouts)(
      '%s: Return whose event text is ahead of the last onChangeText sends the event text',
      (_name, make) => {
        const sent: string[] = [];
        const tree = renderWithTheme(make(v => sent.push(v)));
        const field = input(tree.root);
        changeText(field, 'secon');
        fast(field, [['return', ev('second')]]);
        expect(sent).toEqual(['second']);
        expect(input(tree.root).props.value).toBe('');
      },
    );

    it.each(layouts)(
      '%s: a hardware Enter (two editor actions) right after a fast keystroke still sends once',
      (_name, make) => {
        const sent: string[] = [];
        const tree = renderWithTheme(make(v => sent.push(v)));
        const field = input(tree.root);
        changeText(field, 'o');
        fast(field, [
          ['type', 'ok'],
          ['return', ev('ok')],
          ['return', ev('ok')],
        ]);
        expect(sent).toEqual(['ok']);
        fast(input(tree.root), [
          ['type', 'n'],
          ['return', ev('n')],
          ['return', ev('n')],
        ]);
        expect(sent).toEqual(['ok', 'n']);
      },
    );

    it('controlled (app state): the latest draft is sent and the app clears it; app-driven values are honoured', () => {
      for (const kind of ['stacked', 'capsule', 'input'] as const) {
        const sent: string[] = [];
        const changes: string[] = [];
        let setDraft: (v: string) => void = () => undefined;
        function App(): React.JSX.Element {
          const [value, setValue] = React.useState('');
          setDraft = setValue;
          const onChange = (v: string) => {
            changes.push(v);
            setValue(v);
          };
          const onSubmit = (v: string) => {
            sent.push(v);
            setValue('');
          };
          if (kind === 'stacked') {
            return (
              <ChatComposer
                value={value}
                onChange={onChange}
                onSubmit={onSubmit}
              />
            );
          }
          if (kind === 'capsule') {
            return (
              <ChatComposerCapsule
                value={value}
                onChange={onChange}
                onSubmit={onSubmit}
              />
            );
          }
          return (
            <ChatComposerInput
              value={value}
              onChange={onChange}
              onSubmit={onSubmit}
            />
          );
        }
        const tree = renderWithTheme(<App />);
        const field = input(tree.root);
        changeText(field, 'm');
        fast(field, [
          ['type', 'm1'],
          ['return', ev('m1')],
        ]);
        expect(sent).toEqual(['m1']);
        expect(input(tree.root).props.value).toBe('');
        fast(input(tree.root), [
          ['type', 'k'],
          ['return', ev('k')],
        ]);
        expect(sent).toEqual(['m1', 'k']);
        // The event's text ahead of the last change reaches the app's onChange first.
        changeText(input(tree.root), 'secon');
        fast(input(tree.root), [['return', ev('second')]]);
        expect(sent).toEqual(['m1', 'k', 'second']);
        expect(changes[changes.length - 1]).toBe('second');
        // A value the app sets (no typing) is what Return sends.
        act(() => setDraft('from the app'));
        act(() => input(tree.root).props.onSubmitEditing(ev('from the app')));
        expect(sent).toEqual(['m1', 'k', 'second', 'from the app']);
      }
    });

    it('stop shown or disabled: a fast keystroke + Return sends nothing', () => {
      const sent: string[] = [];
      const stopped = renderWithTheme(
        <ChatComposer
          isStopShown
          onStop={() => undefined}
          onSubmit={v => sent.push(v)}
        />,
      );
      fast(input(stopped.root), [
        ['type', 'k'],
        ['return', ev('k')],
      ]);
      const capsule = renderWithTheme(
        <ChatComposerCapsule
          isStopShown
          onStop={() => undefined}
          onSubmit={v => sent.push(v)}
        />,
      );
      fast(input(capsule.root), [
        ['type', 'k'],
        ['return', ev('k')],
      ]);
      const off = renderWithTheme(
        <ChatComposer isDisabled onSubmit={v => sent.push(v)} />,
      );
      fast(input(off.root), [
        ['type', 'k'],
        ['return', ev('k')],
      ]);
      const offInput = renderWithTheme(
        <ChatComposerInput isDisabled onSubmit={v => sent.push(v)} />,
      );
      fast(input(offInput.root), [
        ['type', 'k'],
        ['return', ev('k')],
      ]);
      expect(sent).toEqual([]);
    });
  });

  it('inside ChatComposer: reads and writes its draft, submits through it, follows its disabled and placeholder', () => {
    const changes: string[] = [];
    let submitted = 0;
    const ctx = composer({
      value: 'ctx draft',
      onChange: t => changes.push(t),
      onSubmit: () => (submitted += 1),
      placeholder: 'Ask anything',
    });
    const tree = renderWithTheme(
      <ChatComposerContext.Provider value={ctx}>
        <ChatComposerInput />
      </ChatComposerContext.Provider>,
    );
    expect(input(tree.root).props).toMatchObject({
      value: 'ctx draft',
      placeholder: 'Ask anything',
    });
    changeText(input(tree.root), 'next');
    expect(changes).toEqual(['next']);
    submit(tree.root);
    expect(submitted).toBe(1);
    expect(ctx.inputControlRef.current).not.toBeNull();
    const off = renderWithTheme(
      <ChatComposerContext.Provider value={{...ctx, isDisabled: true}}>
        <ChatComposerInput />
      </ChatComposerContext.Provider>,
    );
    expect(input(off.root).props.editable).toBe(false);
    expect(input(off.root).props.accessibilityState).toEqual({disabled: true});
  });

  it('reports focus to the group (InputGroupContext) and drops its own border there', () => {
    const reports: boolean[] = [];
    const group: InputGroupValue = {
      label: 'Message',
      size: 'md',
      isDisabled: false,
      isRequired: false,
      setFocused: f => reports.push(f),
    };
    const tree = renderWithTheme(
      <InputGroupContext.Provider value={group}>
        <ChatComposerInput />
      </InputGroupContext.Provider>,
    );
    act(() => input(tree.root).props.onFocus());
    act(() => input(tree.root).props.onBlur());
    expect(reports).toEqual([true, false]);
    const box = tree.root.findAll(
      n => (n.type as unknown) === 'View' && n.props.focusable === false,
    )[0]!;
    expect(flattenedStyle(box).borderWidth).toBe(0);
  });

  it('disabled: not editable and no submit; nothing announced', () => {
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposerInput
        value="x"
        onChange={() => undefined}
        isDisabled
        onSubmit={v => submits.push(v)}
      />,
    );
    expect(input(tree.root).props.editable).toBe(false);
    submit(tree.root);
    expect(submits).toEqual([]);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('forwards InputHandle (focus, blur, isFocused) and nothing else', () => {
    const ref = React.createRef<InputHandle>();
    renderWithTheme(<ChatComposerInput ref={ref} />);
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the TextInput; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<ChatComposerInput id="i" />).root, 'i')
        .props.nativeID,
    ).toBe('i');
    const hidden = findByTestID(
      renderWithTheme(<ChatComposerInput id="i" isHidden />).root,
      'i',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // maxHeight is maxRows × the body line height, which both themes happen to share (24 × 8).
    expectTwoThemes(
      <ChatComposerInput id="i" />,
      root => [findByTestID(root, 'i')],
      {allowEqual: ['maxHeight']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ChatComposerInput id="i" />);
    });
    expect(findByTestID(tree!.root, 'i')).toBeTruthy();
  });
});
