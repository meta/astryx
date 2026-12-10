// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ActionSheet (library addition). What it asks a system host for (the words, the destructive mark, Cancel) and does
 * with the answer, and what it draws without one: the iOS hugging sheet, Android's Material dialog for one choice and
 * its modal sheet for several. Render- and responder-model facts; what UIKit shows is the platform package's evidence.
 * Jest runs with fake timers.
 */
import React from 'react';
import {RootTagContext} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {selectingPlatform} from '../../test/platform';
import {renderWithTheme, themedElement} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {finger, pressHostOf} from '../../test/responder';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {EN_US_STRINGS} from '../i18n/strings';
import {
  ActionSheetProvider,
  type ActionSheetDescription,
  type ActionSheetHost,
} from '../platform/actionSheet';
import type {ShowActionSheetResult} from '../../platform/src/index';
import {
  DISMISS_SETTLE_MS,
  isDismissing,
  presentationMayWait,
} from '../platform/presentationSettle';
import {isPressControlled} from '../platform/pressController';
import {ActionSheet, type ActionSheetProps} from './ActionSheet';
import {ACTION_SHEET_CONTRACT} from './ActionSheet.contract';
import {examples} from './ActionSheet.examples';

function fakeHost(available = true) {
  const shown: ActionSheetDescription[] = [];
  let answer: (result: ShowActionSheetResult) => void = () => undefined;
  const host: ActionSheetHost = {
    isAvailable: () => available,
    version: () => 2,
    show: request => {
      shown.push(request);
      return new Promise(resolve => {
        answer = resolve;
      });
    },
  };
  // `answer(index)` settles the host's `AstryxResult`: the chosen index, or `cancelled` for null (the person's Cancel).
  return {
    host,
    shown,
    answer: (index: number | null) =>
      act(async () =>
        answer(
          index === null ? {ok: false, reason: 'cancelled'} : {ok: true, index},
        ),
      ),
  };
}

const mounted: ReactTestRenderer[] = [];
function render(
  node: React.ReactElement,
  host: ActionSheetHost | null = null,
): ReactTestRenderer {
  const tree = renderWithTheme(
    <ActionSheetProvider host={host}>{node}</ActionSheetProvider>,
  );
  mounted.push(tree);
  return tree;
}
afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

const discard = jest.fn();
const save = jest.fn();
function sheet(props: Partial<ActionSheetProps> = {}): React.ReactElement {
  return (
    <ActionSheet
      id="as"
      isOpen
      onOpenChange={() => undefined}
      title="Discard this draft?"
      actions={[
        {label: 'Discard Draft', variant: 'destructive', onClick: discard},
      ]}
      cancelLabel="Keep Editing"
      {...props}
    />
  );
}
beforeEach(() => {
  discard.mockClear();
  save.mockClear();
});

describe('ActionSheet', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hand-written from core AlertDialog; isOpen, onOpenChange and actions required', () => {
    expect(
      Object.entries(ACTION_SHEET_CONTRACT.core)
        .filter(([, spec]) => spec.required)
        .map(([name]) => name),
    ).toEqual(['isOpen', 'onOpenChange', 'actions']);
  });

  describe('iOS with a system host (UIAlertController through the platform package)', () => {
    it('asks once per opening with the words and the destructive mark; a choice closes the sheet, then runs its onClick', async () => {
      await selectingPlatform('ios', async () => {
        const fake = fakeHost();
        const onOpenChange = jest.fn();
        const tree = render(
          sheet({
            onOpenChange,
            description: 'It will not be saved.',
            actions: [
              {
                label: 'Discard Draft',
                variant: 'destructive',
                onClick: discard,
              },
              {label: 'Save Draft', onClick: save},
            ],
          }),
          fake.host,
        );
        expect(tree.toJSON()).toBeNull();
        expect(fake.shown).toEqual([
          {
            title: 'Discard this draft?',
            message: 'It will not be saved.',
            actions: [
              {label: 'Discard Draft', isDestructive: true},
              {label: 'Save Draft'},
            ],
            cancelLabel: 'Keep Editing',
          },
        ]);
        const order: string[] = [];
        onOpenChange.mockImplementation(() => order.push('close'));
        save.mockImplementation(() => order.push('save'));
        await fake.answer(1);
        expect(order).toEqual(['close', 'save']);
        expect(discard).not.toHaveBeenCalled();
      });
    });

    it('gap gap-art-sheet-then-picker: an answer starts a dismissal window, so a picker the action opens waits until UIKit has dismissed the alert', async () => {
      await selectingPlatform('ios', async () => {
        const fake = fakeHost();
        let mayWait: boolean | undefined;
        render(
          sheet({
            actions: [
              {
                label: 'Photo Library',
                onClick: () => (mayWait = presentationMayWait()),
              },
            ],
          }),
          fake.host,
        );
        await fake.answer(0);
        expect(mayWait).toBe(true);
        act(() => jest.advanceTimersByTime(DISMISS_SETTLE_MS));
        expect(isDismissing()).toBe(false);
      });
    });

    it('names the calling surface (its root tag), so the system sheet presents over that surface', async () => {
      await selectingPlatform('ios', async () => {
        const fake = fakeHost();
        render(
          <RootTagContext.Provider value={21 as never}>
            {sheet()}
          </RootTagContext.Provider>,
          fake.host,
        );
        expect(fake.shown[0]).toMatchObject({
          title: 'Discard this draft?',
          rootTag: 21,
        });
        await fake.answer(null);
      });
    });

    it('Cancel (null) closes with no choice; an answer after the sheet was closed or unmounted is ignored', async () => {
      await selectingPlatform('ios', async () => {
        const fake = fakeHost();
        const onOpenChange = jest.fn();
        render(sheet({onOpenChange}), fake.host);
        await fake.answer(null);
        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(discard).not.toHaveBeenCalled();
        const late = fakeHost();
        const lateChange = jest.fn();
        const tree = render(sheet({onOpenChange: lateChange}), late.host);
        act(() =>
          tree.update(
            themedElement(
              <ActionSheetProvider host={late.host}>
                {sheet({onOpenChange: lateChange, isOpen: false})}
              </ActionSheetProvider>,
            ),
          ),
        );
        await late.answer(0);
        expect(lateChange).not.toHaveBeenCalled();
        expect(discard).not.toHaveBeenCalled();
      });
    });
  });

  it('iOS without a host: a drawn hugging sheet — title, the destructive choice, then Cancel; each a press-controlled Button', () => {
    selectingPlatform('ios', () => {
      const onOpenChange = jest.fn();
      const tree = render(sheet({onOpenChange}), fakeHost(false).host);
      const drawn = tree.root.findByType(BottomSheet);
      expect(drawn.props).toMatchObject({
        isOpen: true,
        height: 'hug',
        label: 'Discard this draft?',
      });
      const choice = pressHostOf(findByTestID(tree.root, 'as-action-0'));
      expect(choice.props.accessibilityLabel).toBe('Discard Draft');
      expect(isPressControlled(choice.props.onTouchStart)).toBe(true);
      finger(choice, 10, 10).move(40, 10).release();
      expect(discard).not.toHaveBeenCalled();
      finger(
        pressHostOf(findByTestID(tree.root, 'as-action-0')),
        10,
        10,
      ).release();
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(discard).toHaveBeenCalledTimes(1);
      press(pressHostOf(findByTestID(tree.root, 'as-cancel')));
      expect(discard).toHaveBeenCalledTimes(1);
      // A swipe down or a scrim tap closes the drawn sheet with no choice.
      act(() => drawn.props.onOpenChange(false));
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });
  });

  it('Android, one choice: Material 3’s dialog (the library AlertDialog); its action runs the choice, Cancel does not', () => {
    selectingPlatform('android', () => {
      const onOpenChange = jest.fn();
      const tree = render(sheet({onOpenChange}), fakeHost().host);
      const dialog = tree.root.findByType(AlertDialog);
      expect(dialog.props).toMatchObject({
        isOpen: true,
        title: 'Discard this draft?',
        actionLabel: 'Discard Draft',
        actionVariant: 'destructive',
        cancelLabel: 'Keep Editing',
      });
      act(() => dialog.props.onOpenChange(false));
      expect(discard).not.toHaveBeenCalled();
      act(() => dialog.props.onAction());
      expect(discard).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it('Android, several choices: a modal bottom sheet of Buttons; the catalog’s Cancel by default', () => {
    selectingPlatform('android', () => {
      const tree = render(
        <ActionSheet
          id="as"
          isOpen
          onOpenChange={() => undefined}
          actions={[
            {label: 'Delete Photo', variant: 'destructive', onClick: discard},
            {label: 'Save to Files', onClick: save},
          ]}
        />,
      );
      expect(tree.root.findAllByType(AlertDialog)).toHaveLength(0);
      expect(tree.root.findByType(BottomSheet).props.height).toBe('hug');
      press(pressHostOf(findByTestID(tree.root, 'as-action-1')));
      expect(save).toHaveBeenCalledTimes(1);
      expect(
        pressHostOf(findByTestID(tree.root, 'as-cancel')).props
          .accessibilityLabel,
      ).toBe(EN_US_STRINGS.cancel);
      expect(queryByTestID(tree.root, 'as-action-2')).toBeNull();
    });
  });
});
