// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposer. These tests check what the view tree sets (slots, draft and submit wiring, send/stop, focus raise,
 * status), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text, TextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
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
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
} from '../../test/tree';
import {FieldStatus} from '../FieldStatus/FieldStatus';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatComposer, useChatComposerContext} from './ChatComposer';
import type {InputHandle} from '../contract/base';
import {CHAT_COMPOSER_CONTRACT} from './ChatComposer.contract';
import {examples} from './ChatComposer.examples';
import {ChatSendButton} from './ChatSendButton';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}
const field = (root: renderer.ReactTestInstance) => root.findByType(TextInput);
const sendButton = (root: renderer.ReactTestInstance) =>
  findAllByRole(root, 'button').find(n =>
    ['Send', 'Stop'].includes(n.props.accessibilityLabel),
  )!;

describe('ChatComposer', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc (density balanced, elevation low, statusPosition bottom); nothing web-only', () => {
    expect(CHAT_COMPOSER_CONTRACT.core.onSubmit?.required).toBe(true);
    expect(CHAT_COMPOSER_CONTRACT.core.elevation).toMatchObject({
      values: ['none', 'low'],
      default: 'low',
    });
    expect(CHAT_COMPOSER_CONTRACT.core.statusPosition?.default).toBe('bottom');
    expect(CHAT_COMPOSER_CONTRACT.webOnly).toEqual([]);
  });

  it('uncontrolled: typing enables send; send submits the draft and clears it', () => {
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposer onSubmit={v => submits.push(v)} />,
    );
    expect(sendButton(tree.root).props.accessibilityState).toEqual({
      disabled: true,
    });
    changeText(field(tree.root), 'Hello there');
    expect(sendButton(tree.root).props.accessibilityState).toEqual({
      disabled: false,
    });
    press(sendButton(tree.root));
    expect(submits).toEqual(['Hello there']);
    expect(field(tree.root).props.value).toBe('');
    changeText(field(tree.root), '   ');
    act(() => field(tree.root).props.onSubmitEditing());
    expect(submits).toEqual(['Hello there']);
  });

  it('controlled: value/onChange pair; Return submits through the composer; placeholder reaches the input', () => {
    const changes: string[] = [];
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposer
        value="draft"
        onChange={v => changes.push(v)}
        onSubmit={v => submits.push(v)}
        placeholder="Ask anything"
      />,
    );
    expect(field(tree.root).props).toMatchObject({
      value: 'draft',
      placeholder: 'Ask anything',
    });
    changeText(field(tree.root), 'draft!');
    expect(changes).toEqual(['draft!']);
    act(() => field(tree.root).props.onSubmitEditing());
    expect(submits).toEqual(['draft']);
    expect(field(tree.root).props.value).toBe('draft');
  });

  it('stop: isStopShown swaps send for stop, which calls onStop; no submit while stopped', () => {
    const stops: number[] = [];
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposer
        value="x"
        onChange={() => undefined}
        isStopShown
        onStop={() => stops.push(1)}
        onSubmit={v => submits.push(v)}
      />,
    );
    const stop = sendButton(tree.root);
    expect(stop.props.accessibilityLabel).toBe('Stop');
    press(stop);
    expect(stops).toEqual([1]);
    act(() => field(tree.root).props.onSubmitEditing());
    expect(submits).toEqual([]);
  });

  it('disabled: the field is read-only, send disabled, the body muted', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <ChatComposer
          id="c"
          value="x"
          onChange={() => undefined}
          isDisabled
          onSubmit={() => undefined}
        />
        <Probe onValue={v => (a = v)} />
      </>,
    );
    expect(field(tree.root).props.editable).toBe(false);
    expect(sendButton(tree.root).props.accessibilityState).toEqual({
      disabled: true,
    });
    expect(flattenedStyle(findByTestID(tree.root, 'c')).backgroundColor).toBe(
      a!.tokens.color.backgroundMuted,
    );
  });

  it('elevation: low at rest raises to med while the field has focus; none is flat with a border', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <ChatComposer id="c" onSubmit={() => undefined} />
        <Probe onValue={v => (a = v)} />
      </>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'c')).boxShadow).toEqual(
      a!.tokens.shadow.low,
    );
    act(() => field(tree.root).props.onFocus());
    expect(flattenedStyle(findByTestID(tree.root, 'c')).boxShadow).toEqual(
      a!.tokens.shadow.med,
    );
    act(() => field(tree.root).props.onBlur());
    expect(flattenedStyle(findByTestID(tree.root, 'c')).boxShadow).toEqual(
      a!.tokens.shadow.low,
    );
    const flat = flattenedStyle(
      findByTestID(
        renderWithTheme(
          <ChatComposer id="c" elevation="none" onSubmit={() => undefined} />,
        ).root,
        'c',
      ),
    );
    expect(flat.boxShadow).toBeUndefined();
    expect(flat.borderWidth).toBe(a!.tokens.size.borderWidth);
    expect(flattenedStyle(field(tree.root)).borderWidth).toBeUndefined();
  });

  it('slots: drawer, header actions/context, footer and send actions, custom send button and input', () => {
    const tree = renderWithTheme(
      <ChatComposer
        onSubmit={() => undefined}
        drawer={<Text testID="drawer">d</Text>}
        headerActions={<Text testID="ha">h</Text>}
        headerContext={<Text testID="hc">c</Text>}
        footerActions={<Text testID="fa">f</Text>}
        sendActions={<Text testID="sa">s</Text>}
        sendButton={<Text testID="sb">send</Text>}
        input={<Text testID="in">input</Text>}
      />,
    );
    for (const id of ['drawer', 'ha', 'hc', 'fa', 'sa', 'sb', 'in']) {
      expect(findByTestID(tree.root, id)).toBeTruthy();
    }
    expect(tree.root.findAllByType(ChatSendButton)).toHaveLength(0);
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
  });

  it('useChatComposerContext exposes the contract to a custom input; a body tap focuses the registered input', () => {
    let seen: ReturnType<typeof useChatComposerContext> = null;
    function Custom() {
      seen = useChatComposerContext();
      const ctx = seen!;
      React.useEffect(() => {
        ctx.inputControlRef.current = {focus: () => focused.push(1)};
      }, [ctx.inputControlRef]);
      return <Text testID="custom">{ctx.value}</Text>;
    }
    const focused: number[] = [];
    const tree = renderWithTheme(
      <ChatComposer
        id="c"
        value="hi"
        onChange={() => undefined}
        onSubmit={() => undefined}
        density="compact"
        input={<Custom />}
      />,
    );
    expect(seen!).toMatchObject({
      value: 'hi',
      canSend: true,
      isDisabled: false,
      isStopShown: false,
      density: 'compact',
    });
    press(findByTestID(tree.root, 'c'));
    expect(focused).toEqual([1]);
    expect(findByTestID(tree.root, 'c').props.accessible).toBe(false);
    expect(useChatComposerContext).toBeDefined();
  });

  it('ref (library addition): focus, blur and isFocused reach the composer’s input, default or custom', () => {
    const calls: string[] = [];
    function Custom() {
      const ctx = useChatComposerContext()!;
      React.useEffect(() => {
        ctx.inputControlRef.current = {
          focus: () => calls.push('focus'),
          blur: () => calls.push('blur'),
          isFocused: () => true,
        };
      }, [ctx.inputControlRef]);
      return <Text testID="custom">{ctx.value}</Text>;
    }
    const ref = React.createRef<InputHandle>();
    renderWithTheme(
      <ChatComposer ref={ref} onSubmit={() => undefined} input={<Custom />} />,
    );
    act(() => ref.current!.focus());
    act(() => ref.current!.blur());
    expect(calls).toEqual(['focus', 'blur']);
    expect(ref.current!.isFocused()).toBe(true);
    // The default ChatComposerInput registers its RN TextInput's focus, blur and isFocused.
    const plain = React.createRef<InputHandle>();
    const tree = renderWithTheme(
      <ChatComposer ref={plain} onSubmit={() => undefined} />,
    );
    const textField = tree.root.findByType(TextInput).instance as {
      focus: () => void;
      blur: () => void;
    };
    const focus = jest
      .spyOn(textField, 'focus')
      .mockImplementation(() => undefined);
    act(() => plain.current!.focus());
    expect(focus).toHaveBeenCalledTimes(1);
    expect(Object.keys(plain.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('status: detached FieldStatus below (or above); announced once when it appears after mount, not by FieldStatus again', () => {
    const view = (
      status?: {type: 'error' | 'warning'; message: string},
      top = false,
    ) => (
      <ChatComposer
        id="c"
        onSubmit={() => undefined}
        {...(status ? {status} : null)}
        {...(top ? {statusPosition: 'top' as const} : null)}
      />
    );
    const tree = renderWithTheme(view());
    expect(tree.root.findAllByType(FieldStatus)).toHaveLength(0);
    act(() =>
      tree.update(themedElement(view({type: 'error', message: 'Not sent'}))),
    );
    expect(tree.root.findByType(FieldStatus).props).toMatchObject({
      type: 'error',
      message: 'Not sent',
      variant: 'detached',
    });
    expect(fakeAccessibilityInfo.announcements).toEqual(['Not sent']);
    act(() =>
      tree.update(
        themedElement(view({type: 'error', message: 'Not sent'}, true)),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Not sent']);
    const mounted = renderWithTheme(
      view({type: 'warning', message: 'Near the limit'}),
    );
    expect(mounted.root.findByType(FieldStatus)).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['Not sent']);
  });

  it('base props: id → testID + nativeID on the body; isHidden hides it with its status', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatComposer id="c" onSubmit={() => undefined} />)
          .root,
        'c',
      ).props.nativeID,
    ).toBe('c');
    const tree = renderWithTheme(
      <ChatComposer
        id="c"
        isHidden
        status={{type: 'error', message: 'x'}}
        onSubmit={() => undefined}
      />,
    );
    const hidden = findByTestID(tree.root, 'c');
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    expect(
      flattenedStyle(tree.root.findAll(n => (n.type as unknown) === 'View')[0]!)
        .display,
    ).toBe('none');
    expect(queryByTestID(tree.root, 'missing')).toBeNull();
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatComposer id="c" onSubmit={() => undefined} />,
      root => [findByTestID(root, 'c')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ChatComposer id="c" onSubmit={() => undefined} />,
      );
    });
    expect(findByTestID(tree!.root, 'c')).toBeTruthy();
  });
});

describe('ChatComposer leadingAccessory (library addition)', () => {
  const plus = (
    <Text
      testID="plus"
      accessibilityRole="button"
      accessibilityLabel="Add attachment"
      accessibilityHint="Opens photos and files to attach">
      +
    </Text>
  );
  const theme = () => {
    let a: Astryx | undefined;
    renderWithTheme(<Probe onValue={v => (a = v)} />);
    return a!;
  };
  const isInside = (
    node: renderer.ReactTestInstance,
    ancestor: renderer.ReactTestInstance,
  ) => {
    for (
      let current: renderer.ReactTestInstance | null = node;
      current;
      current = current.parent
    ) {
      if (current === ancestor) {
        return true;
      }
    }
    return false;
  };

  it('contract: leadingAccessory is the one library addition; there is no layout prop (the one-row shape is ChatComposerCapsule)', () => {
    expect(CHAT_COMPOSER_CONTRACT.core.leadingAccessory).toMatchObject({
      kind: 'content',
      required: false,
    });
    expect(CHAT_COMPOSER_CONTRACT.core).not.toHaveProperty('layout');
    expect(CHAT_COMPOSER_CONTRACT.divergesFromUpstream).toEqual([
      'leadingAccessory',
    ]);
  });

  it('the body stays the stacked one: chat radius, density padding, the footer row below the input, md send', () => {
    const a = theme();
    const tree = renderWithTheme(
      <ChatComposer id="c" onSubmit={() => undefined} />,
    );
    const body = flattenedStyle(findByTestID(tree.root, 'c'));
    expect(body).toMatchObject({
      borderRadius: a.tokens.radius.chat,
      padding: a.tokens.space.s3,
    });
    expect(flattenedStyle(sendButton(tree.root))).toMatchObject({
      width: a.tokens.size.elementMd,
      height: a.tokens.size.elementMd,
    });
  });

  it("leadingAccessory sits outside the body, before it, on the footer row's line; it keeps its name and hint", () => {
    const a = theme();
    const tree = renderWithTheme(
      <ChatComposer
        id="c"
        leadingAccessory={plus}
        onSubmit={() => undefined}
      />,
    );
    const body = findByTestID(tree.root, 'c');
    const accessory = findByTestID(tree.root, 'plus');
    expect(isInside(accessory, body)).toBe(false);
    const hosts = tree.root.findAll(n => typeof n.type === 'string');
    expect(hosts.indexOf(accessory)).toBeLessThan(hosts.indexOf(body));
    let wrapper = accessory.parent!;
    while (
      typeof wrapper.type !== 'string' ||
      flattenedStyle(wrapper).marginBottom === undefined
    ) {
      wrapper = wrapper.parent!;
    }
    expect(flattenedStyle(wrapper)).toMatchObject({
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: a.tokens.space.s3,
    });
    expect(accessory.props).toMatchObject({
      accessibilityLabel: 'Add attachment',
      accessibilityHint: 'Opens photos and files to attach',
    });
  });
});
