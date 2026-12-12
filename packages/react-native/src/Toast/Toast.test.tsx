// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Toast. These tests check what the view tree sets (cards, timing, colours, accessibility properties, callbacks,
 * announcements), not what VoiceOver or TalkBack read or what a device draws. Jest runs with fake timers.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme as renderThemed,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  press,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {LayerProvider} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import {Text} from '../Text/Text';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Toast, type ToastProps} from './Toast';
import {TOAST_CONTRACT} from './Toast.contract';
import {examples} from './Toast.examples';

const light = neutralTheme.light.color;
const dark = neutralTheme.dark.color;
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
function mount(
  props: Partial<ToastProps> = {},
  options: Parameters<typeof renderThemed>[1] = {},
) {
  const onDismiss = jest.fn();
  const onHide = jest.fn();
  const tree = track(
    renderThemed(
      <Toast
        id="t"
        body="Changes saved"
        onDismiss={onDismiss}
        onHide={onHide}
        {...props}
      />,
      options,
    ),
  );
  return {tree, onDismiss, onHide};
}
const card = (tree: ReactTestRenderer) => queryByTestID(tree.root, 't');
const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));

describe('Toast', () => {
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

  it('web parity: core Toast padding and gaps (space.s4 all round, space.s3 to the end column)', () => {
    const {tree} = mount();
    const space = neutralTheme.light.space;
    expect(flattenedStyle(card(tree)!)).toMatchObject({
      padding: space.s4,
      gap: space.s3,
    });
    expect(flattenedStyle(card(tree)!).minHeight).toBeUndefined();
  });

  it('a card too narrow for the words beside the end content wraps it under them, at the end edge', () => {
    const tree = renderThemed(
      <LayerProvider>
        <Toast
          id="t"
          body="Message archived"
          isAutoHide={false}
          endContent={<Text>Undo</Text>}
          onDismiss={() => undefined}
        />
      </LayerProvider>,
    );
    const box = card(tree)!;
    expect(flattenedStyle(box)).toMatchObject({
      flexDirection: 'row',
      flexWrap: 'wrap',
    });
    const body = box.findAll(
      node =>
        typeof node.type === 'string' && flattenedStyle(node).flexBasis === 0,
    )[0]!;
    expect(flattenedStyle(body).minWidth).toBe(
      neutralTheme.light.space.s12 * 2,
    );
    expect(
      box.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).marginStart === 'auto',
      ).length,
    ).toBe(1);
  });

  it('VA-41: the doc stage puts the toasts’ layer under its controls, grown with the text size, never over them', () => {
    const example = examples.examples.find(item => item.id === 'default')!;
    const tree = renderThemed(
      <>{example.render(example.props as never, {} as never)}</>,
    );
    const area = findByTestID(tree.root, 'toast-stage-area');
    // The area holds the layer (and the toast) but not the "Show again" control.
    expect(area.findAllByType(LayerProvider)).toHaveLength(1);
    expect(
      area.findAll(node => node.props.label === 'Show again'),
    ).toHaveLength(0);
    expect(
      tree.root.findAll(node => node.props.label === 'Show again').length,
    ).toBeGreaterThan(0);
    expect(flattenedStyle(area).height).toBe(neutralTheme.light.space.s12 * 3);
    const large = renderThemed(
      <>{example.render(example.props as never, {} as never)}</>,
      {textScale: 2},
    );
    expect(
      flattenedStyle(findByTestID(large.root, 'toast-stage-area')).height,
    ).toBe(neutralTheme.light.space.s12 * 6);
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: info, 5000 ms, overwrite; body kept as content (sameMeaning); renderContent web-only; A5 overrides', () => {
    const core = TOAST_CONTRACT.core;
    expect([
      core.type?.default,
      core.autoHideDuration?.default,
      core.collisionBehavior?.default,
    ]).toEqual(['info', 5000, 'overwrite']);
    expect([
      core.body?.kind,
      core.body?.required,
      core.onDismiss?.required,
    ]).toEqual(['content', true, true]);
    expect(TOAST_CONTRACT.webOnly).toEqual(['renderContent']);
    expect(TOAST_CONTRACT.typeOverrides).toEqual(['onHide', 'onDismiss']);
  });

  it('info: the inverted surface with on-colour words; error: the inverted error red', () => {
    const info = mount();
    expect(flattenedStyle(card(info.tree)!)).toMatchObject({
      backgroundColor: light.backgroundInverted,
      borderRadius: neutralTheme.light.radius.container,
    });
    expect(
      flattenedStyle(findByText(info.tree.root, 'Changes saved')).color,
    ).toBe(light.onDark);
    const inDark = mount({}, {mode: 'dark'});
    expect(flattenedStyle(card(inDark.tree)!).backgroundColor).toBe(
      dark.backgroundInverted,
    );
    expect(
      flattenedStyle(findByText(inDark.tree.root, 'Changes saved')).color,
    ).toBe(dark.onLight);
    const error = mount({type: 'error'});
    expect(flattenedStyle(card(error.tree)!).backgroundColor).toBe(
      light.backgroundErrorInverted,
    );
  });

  it('info auto-hides after autoHideDuration: onDismiss("auto"), then onHide("auto") once it has left', () => {
    const {tree, onDismiss, onHide} = mount();
    advance(4999);
    expect(onDismiss).not.toHaveBeenCalled();
    advance(1);
    expect(onDismiss).toHaveBeenCalledWith('auto');
    expect(onHide).not.toHaveBeenCalled();
    act(() => jest.runAllTimers());
    expect(onHide).toHaveBeenCalledWith('auto');
    expect(card(tree)).toBeNull();
  });

  it('error persists by default; isAutoHide overrides either way; autoHideDuration is honoured', () => {
    const error = mount({type: 'error'});
    advance(60000);
    expect(error.onDismiss).not.toHaveBeenCalled();
    const timed = mount({
      type: 'error',
      isAutoHide: true,
      autoHideDuration: 1000,
    });
    advance(1000);
    expect(timed.onDismiss).toHaveBeenCalledWith('auto');
    const kept = mount({isAutoHide: false});
    advance(60000);
    expect(kept.onDismiss).not.toHaveBeenCalled();
  });

  it('the dismiss button dismisses once with "manual"; it is named by the localized dismiss word', () => {
    const {tree, onDismiss, onHide} = mount();
    const button = findByTestID(tree.root, 't-dismiss');
    expectAccessible(button, {role: 'button', label: EN_US_STRINGS.dismiss});
    press(button);
    press(button);
    expect(onDismiss.mock.calls).toEqual([['manual']]);
    act(() => jest.runAllTimers());
    expect(onHide.mock.calls).toEqual([['manual']]);
  });

  it('a host may clear its own state in onDismiss: no render-phase update warning (setup fails on console.error)', () => {
    function Host({inLayer}: {inLayer: boolean}) {
      const [notice, setNotice] = React.useState<string | null>('Link copied');
      const toast = notice ? (
        <Toast id="t" body={notice} onDismiss={() => setNotice(null)} />
      ) : null;
      return inLayer ? <LayerProvider>{toast}</LayerProvider> : toast;
    }
    for (const inLayer of [false, true]) {
      const tree = track(renderThemed(<Host inLayer={inLayer} />));
      press(findByTestID(tree.root, 't-dismiss'));
      expect(queryByTestID(tree.root, 't')).toBeNull();
      const timed = track(renderThemed(<Host inLayer={inLayer} />));
      advance(5000);
      expect(queryByTestID(timed.root, 't')).toBeNull();
    }
  });

  it('end content sits before the dismiss button', () => {
    const {tree} = mount({
      endContent: (
        <React.Fragment>
          <Toast
            id="inner"
            body="x"
            onDismiss={() => undefined}
            isAutoHide={false}
          />
        </React.Fragment>
      ),
    });
    const order = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          ['inner', 't-dismiss'].includes(node.props.testID),
      )
      .map(node => node.props.testID);
    expect(order).toEqual(['inner', 't-dismiss']);
  });

  it('announces the body once when it appears (polite info, assertive error); not again for the same words', () => {
    const {tree} = mount({isAutoHide: false});
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Information, Changes saved',
    ]);
    act(() =>
      tree.update(
        themedElement(
          <Toast
            id="t"
            body="Changes saved"
            onDismiss={() => undefined}
            isAutoHide={false}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Information, Changes saved',
    ]);
    act(() =>
      tree.update(
        themedElement(
          <Toast
            id="t"
            body="All changes saved"
            onDismiss={() => undefined}
            isAutoHide={false}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Information, Changes saved',
      'Information, All changes saved',
    ]);
  });

  it('the type word leads the message element and the announcement (strings catalog); the dismiss stays its own element', () => {
    const error = track(
      renderThemed(
        <Toast
          id="e"
          type="error"
          body="Could not save"
          onDismiss={() => undefined}
        />,
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Error, Could not save',
    ]);
    expectAccessible(findByTestID(error.root, 'e-message'), {
      role: 'text',
      label: 'Error, Could not save',
      accessible: true,
    });
    expectAccessible(findByTestID(error.root, 'e-dismiss'), {
      role: 'button',
      label: 'Dismiss',
    });
    fakeAccessibilityInfo.reset();
    const info = track(
      renderThemed(<Toast id="i" body="Saved" onDismiss={() => undefined} />),
    );
    expectAccessible(findByTestID(info.root, 'i-message'), {
      label: 'Information, Saved',
    });
    const localized = track(
      renderThemed(
        <Toast id="l" type="error" body="Échec" onDismiss={() => undefined} />,
        {strings: {statusError: 'Erreur'}},
      ),
    );
    expectAccessible(findByTestID(localized.root, 'l-message'), {
      label: 'Erreur, Échec',
    });
    // An element body cannot be composed into one label: a hidden type word leads it.
    const element = track(
      renderThemed(
        <Toast id="x" body={<Text>Custom</Text>} onDismiss={() => undefined} />,
      ),
    );
    expect(textContent(findByTestID(element.root, 'x-type'))).toBe(
      'Information',
    );
  });

  it('in a LayerProvider: the card floats in the toast region at the bottom of the safe area', () => {
    const tree = track(
      renderThemed(
        <LayerProvider>
          <Toast id="t" body="Saved" onDismiss={() => undefined} />
        </LayerProvider>,
      ),
    );
    const region = findByTestID(tree.root, 'astryx-toast-region');
    expect(flattenedStyle(region)).toMatchObject({
      position: 'absolute',
      bottom: neutralTheme.light.space.s4,
    });
    expect(
      region.findAll(
        node => node.props.testID === 't' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
  });

  it('clears the app chrome over the edge (InsetsProvider chrome: a tab bar), on top of the safe area; insets alone stay unchanged', () => {
    const bar = neutralTheme.light.space.s12;
    const safe = neutralTheme.light.space.s8;
    const tree = track(
      renderThemed(
        <InsetsProvider
          insets={{top: 0, right: 0, bottom: safe, left: 0}}
          chrome={{bottom: bar}}>
          <LayerProvider>
            <Toast id="t" body="Saved" onDismiss={() => undefined} />
          </LayerProvider>
        </InsetsProvider>,
      ),
    );
    expect(
      flattenedStyle(findByTestID(tree.root, 'astryx-toast-region')),
    ).toMatchObject({bottom: safe + bar + neutralTheme.light.space.s4});
    const top = track(
      renderThemed(
        <InsetsProvider
          insets={{top: safe, right: 0, bottom: 0, left: 0}}
          chrome={{top: bar, bottom: bar}}>
          <LayerProvider toast={{position: 'topEnd'}}>
            <Toast id="t" body="Saved" onDismiss={() => undefined} />
          </LayerProvider>
        </InsetsProvider>,
      ),
    );
    expect(
      flattenedStyle(findByTestID(top.root, 'astryx-toast-region')),
    ).toMatchObject({top: safe + bar + neutralTheme.light.space.s4});
  });

  it('uniqueID: overwrite shows the newer toast in the slot; ignore keeps the first and the second never hides', () => {
    const both = (collision: 'overwrite' | 'ignore', onDismiss: jest.Mock) => (
      <LayerProvider>
        <Toast
          id="a"
          body="Syncing"
          uniqueID="sync"
          collisionBehavior={collision}
          onDismiss={onDismiss}
          isAutoHide={false}
        />
        <Toast
          id="b"
          body="Synced"
          uniqueID="sync"
          collisionBehavior={collision}
          onDismiss={onDismiss}
          autoHideDuration={100}
        />
      </LayerProvider>
    );
    const overwrite = track(renderThemed(both('overwrite', jest.fn())));
    expect(queryByTestID(overwrite.root, 'a')).toBeNull();
    expect(findByTestID(overwrite.root, 'b')).toBeTruthy();
    const onDismiss = jest.fn();
    const ignore = track(renderThemed(both('ignore', onDismiss)));
    expect(findByTestID(ignore.root, 'a')).toBeTruthy();
    expect(queryByTestID(ignore.root, 'b')).toBeNull();
    advance(1000);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('base props on the card; isHidden keeps it mounted and hidden, and it does not time out', () => {
    const {tree, onDismiss} = mount({isHidden: true});
    expect(card(tree)!.props.nativeID).toBe('t');
    expect(flattenedStyle(card(tree)!).display).toBe('none');
    advance(10000);
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      <Toast id="t" body="Saved" onDismiss={() => undefined} />,
      root => [findByTestID(root, 't'), findByText(root, 'Saved')],
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(
        <Toast id="t" body="Saved" onDismiss={() => undefined} />,
      );
    });
    track(bare);
    expect(card(bare)).not.toBeNull();
  });
});
