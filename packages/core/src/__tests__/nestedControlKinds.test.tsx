// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file nestedControlKinds.test.tsx
 * @input vitest (jsdom), React Testing Library, ClickableCard,
 *   SelectableCard, Item and TreeList
 * @output Checks that a disclosure summary, a menu checkbox or radio, and an
 *   editable text box count as nested controls in every clickable container:
 *   a click on one does not run the container's action, and a mouse press on
 *   one turns off the container's press paint until the press ends. A row
 *   whose root is a link keeps both, since a press there runs the row
 * @position Testing; validates INTERACTIVE_SELECTORS
 *   (hooks/useClickableContainer) through the containers that compose it
 */

import {fireEvent, render, screen} from '@testing-library/react';
import type {ReactNode} from 'react';
import {describe, expect, it, vi} from 'vitest';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {Item} from '../Item/Item';
import {TreeList} from '../TreeList/TreeList';

const PAINT = '--_nested-press-paint';

interface Control {
  name: string;
  render: () => ReactNode;
}

const CONTROLS: Control[] = [
  {
    name: 'a disclosure summary',
    render: () => (
      <details>
        <summary>Nested</summary>
        Details
      </details>
    ),
  },
  {
    name: 'a menu checkbox',
    render: () => (
      <span role="menuitemcheckbox" aria-checked="false" tabIndex={0}>
        Nested
      </span>
    ),
  },
  {
    name: 'a menu radio',
    render: () => (
      <span role="menuitemradio" aria-checked="false" tabIndex={0}>
        Nested
      </span>
    ),
  },
  {
    name: 'an editable text box',
    render: () => (
      <div role="textbox" contentEditable suppressContentEditableWarning>
        <span>Nested</span>
      </div>
    ),
  },
];

interface Container {
  name: string;
  render: (nested: ReactNode, onAction: () => void) => ReactNode;
  /** The element whose press paint the rule turns off. */
  selector: string;
}

const CONTAINERS: Container[] = [
  {
    name: 'ClickableCard',
    render: (nested, onAction) => (
      <ClickableCard label="Open billing" onClick={onAction}>
        {nested}
      </ClickableCard>
    ),
    selector: '[data-pressable-container]',
  },
  {
    name: 'SelectableCard',
    render: (nested, onAction) => (
      <SelectableCard label="Plan" isSelected={false} onChange={onAction}>
        {nested}
      </SelectableCard>
    ),
    selector: '[data-pressable-container]',
  },
  {
    name: 'Item with onClick',
    render: (nested, onAction) => (
      <Item label="Row" onClick={onAction} endContent={nested} />
    ),
    selector: '.astryx-item',
  },
  {
    name: 'TreeList row',
    render: (nested, onAction) => (
      <TreeList
        items={[
          {id: 'row', label: 'Row', onClick: onAction, endContent: nested},
        ]}
      />
    ),
    selector: '.astryx-tree-list-item',
  },
];

function containerOf(nested: HTMLElement, selector: string): HTMLElement {
  const found = nested.closest(selector);
  if (!(found instanceof HTMLElement)) {
    throw new Error(`no ${selector} around the nested control`);
  }
  return found;
}

describe.each(CONTAINERS)('$name', container => {
  it.each(CONTROLS)('does not run its action for a click on $name', control => {
    const onAction = vi.fn();
    render(container.render(control.render(), onAction));
    fireEvent.click(screen.getByText('Nested'));
    expect(onAction).not.toHaveBeenCalled();
  });

  it.each(CONTROLS)(
    'turns off its press paint for a mouse press on $name, until the press ends',
    control => {
      render(container.render(control.render(), () => {}));
      const nested = screen.getByText('Nested');
      const surface = containerOf(nested, container.selector);
      fireEvent.pointerDown(nested, {pointerType: 'mouse', button: 0});
      expect(surface.style.getPropertyValue(PAINT)).toBe(
        'var(--_nested-press-rest)',
      );
      fireEvent.pointerUp(nested, {pointerType: 'mouse', button: 0});
      expect(surface.style.getPropertyValue(PAINT)).toBe('');
    },
  );
});

describe('a row whose root is a link', () => {
  it.each(CONTROLS)(
    'keeps its press paint for a mouse press on $name, since a press there runs the row',
    control => {
      function RowLink(props: {href?: string; children?: ReactNode}) {
        return <a {...props} />;
      }
      render(
        <Item
          as={RowLink}
          label="Row"
          href="#row"
          endContent={control.render()}
        />,
      );
      const nested = screen.getByText('Nested');
      fireEvent.pointerDown(nested, {pointerType: 'mouse', button: 0});
      expect(
        containerOf(nested, '.astryx-item').style.getPropertyValue(PAINT),
      ).toBe('');
    },
  );
});

describe('an editable region turned off with contenteditable="false"', () => {
  it('stays part of the row, so a click on it runs the row', () => {
    const onAction = vi.fn();
    render(
      <Item
        label="Row"
        onClick={onAction}
        endContent={<span contentEditable={false}>Nested</span>}
      />,
    );
    fireEvent.click(screen.getByText('Nested'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
