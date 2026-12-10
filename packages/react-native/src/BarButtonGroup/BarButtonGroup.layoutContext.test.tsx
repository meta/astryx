// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButtonGroup and the bar's layout measure (BarGroupLayoutContext, AppHeader's narrow-bar title): the group reports
 * from its own root only, and re-provides the context as null around its content, so nothing inside it (its buttons,
 * a group nested in a button's menu, a portal) reports into the header. The buttons are replaced by a probe that reads
 * the context where a button renders.
 */
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {BarGroupLayoutContext} from '../internal/barGroupLayout';
import {BarButtonGroup} from './BarButtonGroup';

const mockSeen: Array<unknown> = [];
jest.mock('../AppHeader/internal/barButton', () => {
  const actual = jest.requireActual('../AppHeader/internal/barButton');
  const ReactInMock = jest.requireActual('react');
  const {BarGroupLayoutContext: mockContext} = jest.requireActual(
    '../internal/barGroupLayout',
  );
  function MockBarButton(): null {
    mockSeen.push(ReactInMock.useContext(mockContext));
    return null;
  }
  return {...actual, BarButtonView: MockBarButton};
});

describe('BarButtonGroup › the bar layout measure', () => {
  beforeEach(() => {
    mockSeen.length = 0;
  });

  it('reports from its root only; its content sees no measure (null), so a nested group or a portal never reports into the header', () => {
    const handler = jest.fn();
    const tree = renderWithTheme(
      <BarGroupLayoutContext.Provider value={handler}>
        <BarButtonGroup
          id="g"
          items={[
            {
              id: 'a',
              label: 'A',
              icon: 'checkDouble',
              onClick: () => undefined,
            },
            {
              id: 'b',
              label: 'B',
              icon: 'moreHorizontal',
              onClick: () => undefined,
            },
          ]}
        />
      </BarGroupLayoutContext.Provider>,
    );
    expect(findByTestID(tree.root, 'g').props.onLayout).toBe(handler);
    expect(mockSeen.length).toBeGreaterThan(0);
    expect(mockSeen.every(value => value === null)).toBe(true);
  });

  it('with no measure above it the group reports nothing', () => {
    const tree = renderWithTheme(
      <BarButtonGroup
        id="g"
        items={[
          {id: 'a', label: 'A', icon: 'checkDouble', onClick: () => undefined},
        ]}
      />,
    );
    expect(findByTestID(tree.root, 'g').props.onLayout).toBeUndefined();
  });
});
