// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pressFeedback.hydration.test.tsx
 * @input Server markup of a page with a Suspense boundary, partial hydration
 *   and a finger's press on a pressable surface the boundary still holds
 * @output Proves the press controller paints no surface React has not
 *   hydrated, so the boundary hydrates with no attribute mismatch, and that a
 *   hydrated surface still paints at once (`spec:AST-013` FR9)
 * @position SSR acceptance test for the press controller (pressFeedback.ts)
 */

import {act, lazy, Suspense, type ReactNode} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createRoot, hydrateRoot, type Root} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {Button} from '../Button/Button';
import {PRESSED_ATTRIBUTE} from './pressFeedback';

function Late(): ReactNode {
  return <Button label="Save" onClick={() => {}} />;
}

// React's private keys and markers that isAwaitingHydration reads.
const UPGRADE_GUARD =
  'If a React upgrade broke this (__reactProps$, __reactContainer$, __reactFiber$ or the Suspense markers), update isAwaitingHydration in utils/pressFeedback.ts';

const page = (content: ReactNode) => (
  <main>
    <Button label="Menu" onClick={() => {}} />
    <Suspense fallback={null}>{content}</Suspense>
  </main>
);

function fingerDown(target: Element): void {
  pressedTarget = target;
  target.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', {bubbles: true, button: 0}), {
      pointerType: 'touch',
      pointerId: 1,
      isPrimary: true,
    }),
  );
}

function fingerUp(target: Element): void {
  pressedTarget = null;
  target.dispatchEvent(
    Object.assign(new MouseEvent('pointerup', {bubbles: true, button: 0}), {
      pointerType: 'touch',
      pointerId: 1,
      isPrimary: true,
    }),
  );
}

let root: Root | null = null;
// Roots a case mounts beside `root`, and the finger a case left down. Each
// case releases them here, also when an assertion fails before its cleanup.
const helperRoots: Root[] = [];
let pressedTarget: Element | null = null;

function helperRoot(container: Element): Root {
  const helper = createRoot(container);
  helperRoots.push(helper);
  return helper;
}

afterEach(() => {
  if (pressedTarget != null) {
    fingerUp(pressedTarget);
  }
  act(() => {
    root?.unmount();
    for (const helper of helperRoots.splice(0)) {
      helper.unmount();
    }
  });
  root = null;
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('press feedback during partial hydration (AST-013 FR9)', () => {
  it('paints no surface React has not hydrated, and that boundary hydrates without a mismatch', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(page(<Late />));
    document.body.append(container);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    let deliver: (module: {default: typeof Late}) => void = () => {};
    const LateCode = lazy(async () => {
      const module = await new Promise<{default: typeof Late}>(resolve => {
        deliver = resolve;
      });
      return module;
    });
    await act(async () => {
      root = hydrateRoot(container, page(<LateCode />));
    });

    // A finger presses the served "Save" button before its boundary
    // hydrates.
    const [menu, save] = container.querySelectorAll('button');
    fingerDown(save);
    expect(save, UPGRADE_GUARD).not.toHaveAttribute(PRESSED_ATTRIBUTE);

    // The boundary's code arrives during the press, and it hydrates.
    await act(async () => {
      deliver({default: Late});
    });
    expect(
      errors.mock.calls.some(call =>
        String(call[0]).includes('hydrated but some attributes'),
      ),
    ).toBe(false);
    fingerUp(save);

    // A surface React has hydrated still paints a finger's press at once.
    fingerDown(menu);
    expect(menu, UPGRADE_GUARD).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(menu);
  });
});

describe('press feedback on a root with no hydrated element around the surface', () => {
  it('paints no surface in a still-loading boundary directly under the root', async () => {
    const tree = (content: ReactNode) => (
      <>
        <Button label="Menu" onClick={() => {}} />
        <Suspense fallback={null}>{content}</Suspense>
      </>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree(<Late />));
    document.body.append(container);
    const LateCode = lazy(async () => {
      const module = await new Promise<{default: typeof Late}>(() => {});
      return module;
    });
    await act(async () => {
      root = hydrateRoot(container, tree(<LateCode />));
    });
    const [, save] = container.querySelectorAll('button');
    fingerDown(save);
    expect(save, UPGRADE_GUARD).not.toHaveAttribute(PRESSED_ATTRIBUTE);
    fingerUp(save);
  });

  it('paints no surface in a root whose only content is a still-loading boundary', async () => {
    const tree = (content: ReactNode) => (
      <Suspense fallback={null}>{content}</Suspense>
    );
    // A hydrated surface elsewhere keeps the controller installed.
    const other = document.createElement('div');
    document.body.append(other);
    const otherRoot = helperRoot(other);
    act(() => otherRoot.render(<Button label="Menu" onClick={() => {}} />));
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree(<Late />));
    document.body.append(container);
    const LateCode = lazy(async () => {
      const module = await new Promise<{default: typeof Late}>(() => {});
      return module;
    });
    await act(async () => {
      root = hydrateRoot(container, tree(<LateCode />));
    });
    const save = container.querySelector('button')!;
    fingerDown(save);
    expect(save, UPGRADE_GUARD).not.toHaveAttribute(PRESSED_ATTRIBUTE);
    fingerUp(save);
  });

  it('paints no surface in a root that has not hydrated yet', async () => {
    const other = document.createElement('div');
    document.body.append(other);
    const otherRoot = helperRoot(other);
    act(() => otherRoot.render(<Button label="Menu" onClick={() => {}} />));
    const container = document.createElement('div');
    const early = <Button label="Early" onClick={() => {}} />;
    container.innerHTML = renderToString(early);
    document.body.append(container);
    const button = container.querySelector('button')!;
    await act(async () => {
      // React hydrates the root after this callback; the press lands first.
      root = hydrateRoot(container, early);
      fingerDown(button);
      expect(button, UPGRADE_GUARD).not.toHaveAttribute(PRESSED_ATTRIBUTE);
      fingerUp(button);
    });
    fingerDown(button);
    expect(button).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(button);
  });

  it('paints markup that is not React-rendered inside a live React tree', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const live = helperRoot(container);
    let host: HTMLDivElement | null = null;
    act(() =>
      live.render(
        <>
          <Button label="Menu" onClick={() => {}} />
          <div
            // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- the case under test is fixed markup React does not render
            dangerouslySetInnerHTML={{
              __html:
                '<button type="button" data-astryx-pressable="">Inner</button>',
            }}
          />
          <div
            ref={element => {
              host = element;
            }}
          />
        </>,
      ),
    );
    const appended = document.createElement('button');
    appended.type = 'button';
    appended.setAttribute('data-astryx-pressable', '');
    host!.append(appended);
    const inner = [...container.querySelectorAll('button')].find(
      button => button.textContent === 'Inner',
    )!;
    for (const button of [inner, appended]) {
      fingerDown(button);
      expect(button).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
      fingerUp(button);
    }
  });

  it('paints a surface in an unmounted root nested inside a live React tree', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const outer = helperRoot(container);
    let holder: HTMLDivElement | null = null;
    act(() =>
      outer.render(
        <>
          <Button label="Menu" onClick={() => {}} />
          <div
            ref={element => {
              holder = element;
            }}
          />
        </>,
      ),
    );
    const inner = createRoot(holder!);
    act(() => inner.render(<Button label="Gone" onClick={() => {}} />));
    act(() => inner.unmount());
    holder!.innerHTML =
      '<button type="button" data-astryx-pressable="">Later</button>';
    const button = holder!.querySelector('button')!;
    fingerDown(button);
    expect(button).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(button);
  });

  it('paints no surface in a document root before its shell hydrates', async () => {
    // A root outside the page keeps the controller installed.
    act(() =>
      helperRoot(document.createElement('div')).render(
        <Button label="Menu" onClick={() => {}} />,
      ),
    );
    const early = <Button label="Early" onClick={() => {}} />;
    document.body.innerHTML = renderToString(early);
    const button = document.body.querySelector('button')!;
    await act(async () => {
      // React hydrates the document after this callback; the press lands
      // first.
      root = hydrateRoot(
        document,
        <html>
          <head />
          <body>{early}</body>
        </html>,
      );
      fingerDown(button);
      expect(button, UPGRADE_GUARD).not.toHaveAttribute(PRESSED_ATTRIBUTE);
      fingerUp(button);
    });
    fingerDown(button);
    expect(button).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(button);
  });

  it('paints markup React did not render beside a hydrated boundary', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(page(<Late />));
    document.body.append(container);
    await act(async () => {
      root = hydrateRoot(container, page(<Late />));
    });
    const [, save] = container.querySelectorAll('button');
    // Placed inside the hydrated boundary's markers.
    const added = document.createElement('button');
    added.type = 'button';
    added.setAttribute('data-astryx-pressable', '');
    save.after(added);
    fingerDown(added);
    expect(added).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(added);
  });

  it('paints markup after a Suspense-looking comment that React did not render', () => {
    const container = document.createElement('div');
    document.body.append(container);
    act(() =>
      helperRoot(container).render(
        <>
          <Button label="Menu" onClick={() => {}} />
          <div
            // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml -- the case under test is fixed markup React does not render
            dangerouslySetInnerHTML={{
              __html:
                '<!--$--><button type="button" data-astryx-pressable="">Inner</button><!--/$-->',
            }}
          />
        </>,
      ),
    );
    const inner = [...container.querySelectorAll('button')].find(
      button => button.textContent === 'Inner',
    )!;
    fingerDown(inner);
    expect(inner).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(inner);
  });

  it('paints no surface in a server-complete boundary that has not hydrated, also inside another one', async () => {
    const Outer = (): ReactNode => (
      <Suspense fallback={null}>
        <Late />
      </Suspense>
    );
    const container = document.createElement('div');
    // Server markup: <!--$--><!--$--><button>Save</button><!--/$--><!--/$-->
    container.innerHTML = renderToString(page(<Outer />));
    document.body.append(container);
    let deliver: () => void = () => {};
    const OuterCode = lazy(
      async () =>
        new Promise<{default: () => ReactNode}>(resolve => {
          deliver = () => resolve({default: Outer});
        }),
    );
    await act(async () => {
      root = hydrateRoot(container, page(<OuterCode />));
    });
    const [, save] = container.querySelectorAll('button');
    fingerDown(save);
    expect(save, UPGRADE_GUARD).not.toHaveAttribute(PRESSED_ATTRIBUTE);
    fingerUp(save);
    await act(async () => {
      deliver();
    });
    fingerDown(save);
    expect(save).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(save);
  });

  it('paints a served pressable before still-loading code in a boundary React has started to hydrate, as before the check', async () => {
    // Known limit: React gives Ready its props while it hydrates the
    // boundary, then the later child suspends and the boundary stays
    // dehydrated. Ready paints, as it does without the check.
    const content = (late: ReactNode) => (
      <>
        <Button label="Ready" onClick={() => {}} />
        {late}
      </>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(page(content(<Late />)));
    document.body.append(container);
    // This code never loads, so the boundary stays dehydrated.
    const LateCode = lazy(
      async () => new Promise<{default: () => ReactNode}>(() => {}),
    );
    await act(async () => {
      root = hydrateRoot(container, page(content(<LateCode />)), {
        onRecoverableError: () => {},
      });
    });
    const ready = [...container.querySelectorAll('button')].find(
      button => button.textContent === 'Ready',
    )!;
    fingerDown(ready);
    expect(ready).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(ready);
  });

  it('paints a surface placed in a container whose root has unmounted', () => {
    // An installed controller, then a root that renders and unmounts.
    const other = document.createElement('div');
    document.body.append(other);
    const otherRoot = helperRoot(other);
    act(() => otherRoot.render(<Button label="Menu" onClick={() => {}} />));
    const container = document.createElement('div');
    document.body.append(container);
    const gone = createRoot(container);
    act(() => gone.render(<Button label="Gone" onClick={() => {}} />));
    act(() => gone.unmount());
    container.innerHTML =
      '<button type="button" data-astryx-pressable="">Later</button>';
    const button = container.querySelector('button')!;
    fingerDown(button);
    expect(button).toHaveAttribute(PRESSED_ATTRIBUTE, 'on');
    fingerUp(button);
  });
});
