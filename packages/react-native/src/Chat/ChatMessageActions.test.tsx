// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatMessageActions (library addition). These tests check what the view tree sets (the presets drawn, names, toggle
 * state, the toolbar group, ids), the press controller and the capability calls (clipboard, haptics), not what
 * VoiceOver or TalkBack read or what a device draws. Jest runs with fake timers.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingPlatform,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {themedElement} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {finger, pressHostOf} from '../../test/responder';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {isPressControlled} from '../platform/pressController';
import {
  ChatMessageActions,
  type ChatMessageActionsProps,
} from './ChatMessageActions';
import {CHAT_MESSAGE_ACTIONS_CONTRACT} from './ChatMessageActions.contract';
import {examples} from './ChatMessageActions.examples';

let recording: RecordingPlatform;
const mounted: ReactTestRenderer[] = [];
function mount(
  props: Partial<ChatMessageActionsProps> = {},
  withClipboard = true,
): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  const node = <ChatMessageActions id="a" {...props} />;
  act(() => {
    // Without the clipboard (the platform off) the copy affordance is hidden; haptics are off with it too.
    tree = renderer.create(
      themedElement(
        <recording.Provider
          {...(withClipboard ? null : {isPlatformEnabled: false})}>
          {node}
        </recording.Provider>,
      ),
    );
  });
  mounted.push(tree);
  return tree;
}
const button = (tree: ReactTestRenderer, name: string) =>
  pressHostOf(findByTestID(tree.root, `a-${name}`));
const ALL: Partial<ChatMessageActionsProps> = {
  copyText: 'The answer.',
  onRegenerate: jest.fn(),
  onShare: jest.fn(),
  onFeedbackChange: jest.fn(),
};

beforeEach(() => {
  recording = createRecordingPlatform();
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  recording.restore();
});

describe('ChatMessageActions', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hand-written library addition; nothing required, not disabled by default', () => {
    expect(
      Object.values(CHAT_MESSAGE_ACTIONS_CONTRACT.core).some(
        spec => spec.required,
      ),
    ).toBe(false);
    expect(CHAT_MESSAGE_ACTIONS_CONTRACT.core.isDisabled?.default).toBe(false);
    expect(CHAT_MESSAGE_ACTIONS_CONTRACT.core.feedback?.values).toEqual([
      'good',
      'bad',
    ]);
  });

  it('draws each preset only when its input is given, in the order Copy, Good, Bad, Regenerate, Share, then children', () => {
    const tree = mount({...ALL, children: <ChatMessageActions id="extra" />});
    const order = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          /^a-(copy|good|bad|regenerate|share)$/.test(
            String(node.props.testID),
          ),
      )
      .map(node => node.props.testID);
    expect([...new Set(order)]).toEqual([
      'a-copy',
      'a-good',
      'a-bad',
      'a-regenerate',
      'a-share',
    ]);
    expect(queryByTestID(tree.root, 'extra')).not.toBeNull();
    const bare = mount({onShare: jest.fn()});
    for (const name of ['copy', 'good', 'bad', 'regenerate']) {
      expect(queryByTestID(bare.root, `a-${name}`)).toBeNull();
    }
    expect(queryByTestID(bare.root, 'a-share')).not.toBeNull();
  });

  it('a toolbar group named by its label (a hidden leading name, core Toolbar); each action is its own button named by its word', () => {
    const tree = mount(ALL);
    expect(findByText(tree.root, EN_US_STRINGS.messageActions)).toBeDefined();
    expect(findByTestID(tree.root, 'a').props.accessible).toBe(false);
    expect(button(tree, 'copy').props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: EN_US_STRINGS.copy,
    });
    expect(button(tree, 'regenerate').props.accessibilityLabel).toBe(
      EN_US_STRINGS.regenerate,
    );
    expect(button(tree, 'share').props.accessibilityLabel).toBe(
      EN_US_STRINGS.share,
    );
    expect(
      findByText(mount({...ALL, label: 'Reply actions'}).root, 'Reply actions'),
    ).toBeDefined();
  });

  it('Good / Bad are toggles: the next rating, null when the chosen one is pressed again; the toggle haptic moment', () => {
    const onFeedbackChange = jest.fn();
    const tree = mount({onFeedbackChange, feedback: null});
    const good = button(tree, 'good');
    expect(good.props.accessibilityLabel).toBe(EN_US_STRINGS.goodResponse);
    expect(
      good.props.accessibilityState.checked ??
        good.props.accessibilityState.selected,
    ).toBe(false);
    press(good);
    expect(onFeedbackChange).toHaveBeenLastCalledWith('good');
    press(button(tree, 'bad'));
    expect(onFeedbackChange).toHaveBeenLastCalledWith('bad');
    const rated = mount({onFeedbackChange, feedback: 'good'});
    const pressed = button(rated, 'good');
    expect(
      pressed.props.accessibilityState.checked ??
        pressed.props.accessibilityState.selected,
    ).toBe(true);
    press(pressed);
    expect(onFeedbackChange).toHaveBeenLastCalledWith(null);
    expect(recording.moments()).toEqual([
      'toggle:on',
      'toggle:on',
      'toggle:off',
    ]);
  });

  it('Copy: the text goes through the clipboard engine, onCopy, a check named Copied and its announcement; no haptic', async () => {
    const onCopy = jest.fn();
    const tree = mount({copyText: 'The answer.', onCopy});
    await act(async () => press(button(tree, 'copy')));
    expect(recording.copied).toEqual(['The answer.']);
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(button(tree, 'copy').props.accessibilityLabel).toBe(
      EN_US_STRINGS.copied,
    );
    expect(fakeAccessibilityInfo.announcements).toContain(EN_US_STRINGS.copied);
    expect(recording.played).toEqual([]);
  });

  it('Copy is not drawn without a clipboard engine', () => {
    expect(
      queryByTestID(mount({copyText: 'x'}, false).root, 'a-copy'),
    ).toBeNull();
  });

  it('isDisabled turns every action off', () => {
    const onRegenerate = jest.fn();
    const tree = mount({...ALL, onRegenerate, isDisabled: true});
    for (const name of ['copy', 'good', 'bad', 'regenerate', 'share']) {
      expect(button(tree, name).props.accessibilityState.disabled).toBe(true);
    }
    press(button(tree, 'regenerate'));
    expect(onRegenerate).not.toHaveBeenCalled();
  });

  it('press controller: a still tap regenerates; travel past the slop does not', () => {
    const onRegenerate = jest.fn();
    const tree = mount({onRegenerate});
    expect(
      isPressControlled(button(tree, 'regenerate').props.onTouchStart),
    ).toBe(true);
    finger(button(tree, 'regenerate'), 10, 10).move(40, 10).release();
    expect(onRegenerate).not.toHaveBeenCalled();
    finger(button(tree, 'regenerate'), 10, 10).release();
    expect(onRegenerate).toHaveBeenCalledTimes(1);
  });
});
