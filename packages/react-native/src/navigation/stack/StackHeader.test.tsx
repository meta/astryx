// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * StackHeader's composition → stack options (stackHeaderOptions): which part sits in which slot decides the layout.
 * Pure mapping; what the native bar draws is checked on device.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import * as hooks from '../core/hooks';
import {
  StackHeader,
  StackHeaderButton,
  StackHeaderLargeTitle,
  StackHeaderSearch,
  StackHeaderTitle,
  stackHeaderOptions,
} from './StackHeader';

const filter = (
  <StackHeaderButton
    id="filter"
    icon={{sf: 'line.3.horizontal.decrease'}}
    accessibilityLabel="Filter"
  />
);

describe('stackHeaderOptions', () => {
  it('a large title under the row collapses (below)', () => {
    expect(
      stackHeaderOptions({title: <StackHeaderLargeTitle title="Components" />}),
    ).toMatchObject({
      title: 'Components',
      headerLargeTitleEnabled: true,
      headerLargeTitleInRow: false,
    });
    // Slots left out leave the screen's own items alone.
    expect(
      'headerLeftItems' in
        stackHeaderOptions({
          title: <StackHeaderLargeTitle title="Components" />,
        }),
    ).toBe(false);
  });
  it('a large title in the bar row sits beside its buttons (inline)', () => {
    const options = stackHeaderOptions({
      heading: <StackHeaderLargeTitle title="Components" />,
      endContent: filter,
    });
    expect(options).toMatchObject({
      headerLargeTitleEnabled: true,
      headerLargeTitleInRow: true,
    });
    expect(options.headerRightItems).toEqual([
      {
        id: 'filter',
        icon: {sf: 'line.3.horizontal.decrease'},
        accessibilityLabel: 'Filter',
      },
    ]);
  });
  it('a small title has no large title', () => {
    expect(
      stackHeaderOptions({heading: <StackHeaderTitle title="Components" />}),
    ).toMatchObject({
      title: 'Components',
      headerLargeTitleEnabled: false,
      headerLargeTitleInRow: false,
    });
  });
  it('buttons: leading and trailing, fragments looked through, labels kept', () => {
    const options = stackHeaderOptions({
      startContent: <StackHeaderButton label="Edit" />,
      endContent: (
        <>
          {filter}
          <StackHeaderButton label="Add" variant="prominent" />
        </>
      ),
    });
    expect(options.headerLeftItems).toEqual([{label: 'Edit'}]);
    expect(
      options.headerRightItems?.map(
        item =>
          ('id' in item ? item.id : undefined) ??
          ('label' in item ? item.label : undefined),
      ),
    ).toEqual(['filter', 'Add']);
  });
  it('search: under the title (stacked) or in the bar (integrated)', () => {
    expect(
      stackHeaderOptions({search: <StackHeaderSearch placeholder="Find" />})
        .headerSearchBarOptions,
    ).toEqual({placeholder: 'Find', placement: 'stacked'});
    expect(
      stackHeaderOptions({endContent: <StackHeaderSearch placeholder="Find" />})
        .headerSearchBarOptions,
    ).toEqual({placeholder: 'Find', placement: 'integrated'});
    expect(stackHeaderOptions({}).headerSearchBarOptions).toBeUndefined();
  });

  it('StackHeader: a dropped part is cleared, and unmounting clears what it declared', () => {
    const setOptions = jest.fn();
    jest
      .spyOn(hooks, 'useOptionalNavigation')
      .mockReturnValue({setOptions} as never);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <StackHeader
          title={<StackHeaderLargeTitle title="A" />}
          search={<StackHeaderSearch placeholder="Find" />}
        />,
      );
    });
    expect(setOptions).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: 'A',
        headerSearchBarOptions: expect.objectContaining({placeholder: 'Find'}),
      }),
    );
    act(() => {
      tree.update(<StackHeader title={<StackHeaderLargeTitle title="A" />} />);
    });
    expect(setOptions.mock.lastCall?.[0]).toHaveProperty(
      'headerSearchBarOptions',
      undefined,
    );
    act(() => {
      tree.unmount();
    });
    expect(setOptions.mock.lastCall?.[0]).toEqual({
      title: undefined,
      headerLargeTitleEnabled: undefined,
      headerLargeTitleInRow: undefined,
    });
  });
});

describe('the in-row large title stays internal', () => {
  it('is not a public StackOptions key and not exported', () => {
    // prettier-ignore
    // @ts-expect-error headerLargeTitleInRow belongs to StackHeaderInternalOptions, not the public StackOptions.
    const options: import('./options').StackOptions = {headerLargeTitleInRow: true};
    expect(options).toBeDefined();
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    // The package's generated public surface (read from disk: a source file may not import outside src/).
    const publicExports = fs.readFileSync(
      path.join(__dirname, '..', '..', '..', 'public-exports.json'),
      'utf8',
    );
    expect(publicExports).not.toContain('StackHeaderInternalOptions');
  });
});
