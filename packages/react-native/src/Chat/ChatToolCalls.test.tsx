// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatToolCalls. These tests check what the view tree sets (rows, labels, disclosure states, identity), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {Spinner} from '../Spinner/Spinner';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {ChatToolCalls} from './ChatToolCalls';
import {CHAT_TOOL_CALLS_CONTRACT} from './ChatToolCalls.contract';
import {examples} from './ChatToolCalls.examples';

const two = [
  {
    key: 'r',
    name: 'read_file',
    status: 'complete' as const,
    target: 'Button.tsx',
    duration: '120ms',
  },
  {
    key: 't',
    name: 'run_tests',
    status: 'complete' as const,
    target: 'yarn test',
    duration: '1.2s',
    additions: 12,
    deletions: 1,
  },
];
const rowLabels = (root: renderer.ReactTestInstance) =>
  findAllByRole(root, 'text').map(n => n.props.accessibilityLabel as string);

describe('ChatToolCalls', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: calls required, defaultIsExpanded false; xstyle web-only', () => {
    expect(Object.keys(CHAT_TOOL_CALLS_CONTRACT.core)).toEqual([
      'calls',
      'label',
      'isExpanded',
      'defaultIsExpanded',
      'onExpandedChange',
    ]);
    expect(CHAT_TOOL_CALLS_CONTRACT.core.defaultIsExpanded?.default).toBe(
      false,
    );
    expect(CHAT_TOOL_CALLS_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('VA-20: the error message and the Details control start at the name column (glyph slot + row gap)', () => {
    const tree = renderWithTheme(
      <ChatToolCalls
        calls={[
          {
            key: 'e',
            name: 'run_tests',
            status: 'error',
            errorMessage: '2 tests failed',
            resultDetail: 'log',
          },
        ]}
      />,
    );
    const light = neutralTheme.light;
    const column = 16 + light.space.s1_5;
    const message = tree.root.find(
      node =>
        node.props.children === '2 tests failed' &&
        typeof node.type === 'string',
    );
    expect(flattenedStyle(message).paddingStart).toBe(column);
    const details = tree.root.find(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.type === 'string',
    );
    let host = details.parent;
    while (host && flattenedStyle(host).paddingStart === undefined) {
      host = host.parent;
    }
    expect(host && flattenedStyle(host).paddingStart).toBe(column);
    // Every glyph, spinner or icon, sits in the same fixed slot.
    const running = renderWithTheme(
      <ChatToolCalls calls={[{key: 's', name: 'search', status: 'running'}]} />,
    );
    const slot = running.root.find(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).width === 16 &&
        node.props.accessibilityElementsHidden === true,
    );
    expect(flattenedStyle(slot).alignItems).toBe('center');
  });

  it('one call renders inline (no summary); status defaults to complete', () => {
    const tree = renderWithTheme(
      <ChatToolCalls calls={[{name: 'read_file', target: 'a.ts'}]} />,
    );
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
    expect(rowLabels(tree.root)).toEqual(['read_file, a.ts, Complete']);
  });

  it('a group: summary with the localized count; collapsed shows the latest call; uncontrolled toggling', () => {
    const changes: boolean[] = [];
    const tree = renderWithTheme(
      <ChatToolCalls calls={two} onExpandedChange={v => changes.push(v)} />,
    );
    const summary = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(summary, {
      role: 'button',
      label: '2 tool calls',
      state: {expanded: false},
    });
    expect(rowLabels(tree.root)).toEqual([
      'run_tests, yarn test, Complete, 1.2s, 12 lines added, 1 line removed',
    ]);
    press(summary);
    expect(changes).toEqual([true]);
    expect(rowLabels(tree.root)).toHaveLength(2);
    expect(
      findAllByRole(tree.root, 'button')[0]!.props.accessibilityState,
    ).toEqual({expanded: true});
  });

  it('controlled: isExpanded wins and the toggle asks through onExpandedChange; custom label', () => {
    const changes: boolean[] = [];
    const tree = renderWithTheme(
      <ChatToolCalls
        calls={two}
        isExpanded
        label="Checked the build"
        onExpandedChange={v => changes.push(v)}
      />,
    );
    const summary = findAllByRole(tree.root, 'button')[0]!;
    expect(summary.props.accessibilityLabel).toBe('Checked the build');
    press(summary);
    expect(changes).toEqual([false]);
    expect(rowLabels(tree.root)).toHaveLength(2);
  });

  it('defaultIsExpanded starts open; de-DE digits in the count', () => {
    const many = Array.from({length: 1200}, (_, i) => ({name: `t${i}`}));
    const tree = renderWithTheme(
      <ChatToolCalls calls={many.slice(0, 3)} defaultIsExpanded />,
    );
    expect(rowLabels(tree.root)).toHaveLength(3);
    const de = renderWithTheme(<ChatToolCalls calls={many} />, {
      strings: {locale: 'de-DE'},
    });
    expect(findAllByRole(de.root, 'button')[0]!.props.accessibilityLabel).toBe(
      '1.200 tool calls',
    );
  });

  it('running draws a spinner; error shows its message in the error colour and in the row name', () => {
    const tree = renderWithTheme(
      <ChatToolCalls
        calls={[
          {name: 'search', status: 'running'},
          {name: 'test', status: 'error', errorMessage: 'boom'},
        ]}
        defaultIsExpanded
      />,
    );
    expect(tree.root.findAllByType(Spinner)).toHaveLength(1);
    expect(rowLabels(tree.root)).toEqual([
      'search, Running',
      'test, Failed, boom',
    ]);
    const message = findByText(tree.root, 'boom');
    expect(message.props.accessibilityElementsHidden).toBe(true);
    expect(flattenedStyle(message).color).not.toBe(
      flattenedStyle(findByText(tree.root, 'search')).color,
    );
  });

  it('resultDetail opens behind a Details disclosure', () => {
    const tree = renderWithTheme(
      <ChatToolCalls
        calls={[
          {name: 'edit', resultDetail: <Text testID="detail">diff</Text>},
        ]}
      />,
    );
    expect(queryByTestID(tree.root, 'detail')).toBeNull();
    const details = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(details, {
      label: 'Details, edit',
      state: {expanded: false},
    });
    press(details);
    expect(findByTestID(tree.root, 'detail')).toBeTruthy();
  });

  it('rows keep their identity while streaming: earlier calls are not re-mounted', () => {
    const mounts: string[] = [];
    function Detail({name}: {name: string}) {
      React.useEffect(() => {
        mounts.push(name);
      }, [name]);
      return <Text>{`detail ${name}`}</Text>;
    }
    const calls = (n: number) =>
      Array.from({length: n}, (_, i) => ({
        key: `k${i}`,
        name: `c${i}`,
        resultDetail: <Detail name={`c${i}`} />,
      }));
    const tree = renderWithTheme(
      <ChatToolCalls calls={calls(2)} defaultIsExpanded />,
    );
    findAllByRole(tree.root, 'button').slice(1).forEach(press);
    expect(mounts).toEqual(['c0', 'c1']);
    act(() =>
      tree.update(
        themedElement(<ChatToolCalls calls={calls(3)} defaultIsExpanded />),
      ),
    );
    expect(mounts).toEqual(['c0', 'c1']);
    // The open details survived the update: their rows kept their state (no re-mount).
    expect(findByText(tree.root, 'detail c0')).toBeTruthy();
    expect(findByText(tree.root, 'detail c1')).toBeTruthy();
    expect(rowLabels(tree.root)).toHaveLength(3);
  });

  it('nothing announced; empty calls render nothing', () => {
    renderWithTheme(<ChatToolCalls calls={two} />);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    expect(renderWithTheme(<ChatToolCalls calls={[]} />).toJSON()).toBeNull();
  });

  it('base props: id → testID + nativeID on the block; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<ChatToolCalls id="t" calls={two} />).root,
        't',
      ).props.nativeID,
    ).toBe('t');
    const hidden = findByTestID(
      renderWithTheme(<ChatToolCalls id="t" isHidden calls={[{name: 'a'}]} />)
        .root,
      't',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ChatToolCalls calls={[{name: 'read_file', target: 'a.ts'}]} />,
      root => [findByText(root, 'read_file'), findByText(root, 'a.ts')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ChatToolCalls id="t" calls={two} />);
    });
    expect(findByTestID(tree!.root, 't')).toBeTruthy();
  });
});
