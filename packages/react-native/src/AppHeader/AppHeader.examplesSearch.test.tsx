// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The AppHeader page's "default" and "floating" examples search with a working field: on iOS and on Android the text a
 * person types shows in the field, and the floating example draws it in the header's controls row. Render-model facts
 * (the field's value after typing), not keyboard or device behaviour.
 */
import {Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {changeText, queryByTestID} from '../../test/tree';
import {examples} from './AppHeader.examples';

/** The editable text fields in the tree (hosts that take typed text). */
function fields(root: ReactTestInstance): ReactTestInstance[] {
  return root.findAll(
    node =>
      typeof node.type === 'string' &&
      typeof node.props.onChangeText === 'function' &&
      node.props.editable !== false,
  );
}

describe.each(['ios', 'android'] as const)(
  'AppHeader examples on %s: the search field takes typed text',
  os => {
    let restore: () => void = () => undefined;
    beforeEach(() => {
      jest.useFakeTimers();
      const replaced = jest.replaceProperty(
        Platform,
        'OS',
        os as typeof Platform.OS,
      );
      restore = () => replaced.restore();
    });
    afterEach(() => {
      restore();
      jest.useRealTimers();
    });

    it.each(['default', 'floating'])('%s: typing shows in the field', id => {
      const example = examples.examples.find(entry => entry.id === id)!;
      const tree = renderWithTheme(
        example.render!(example.props as never, {} as never),
      );
      act(() => jest.runOnlyPendingTimers());
      const [field] = fields(tree.root);
      expect(field).toBeDefined();
      changeText(field!, 'report');
      act(() => jest.runOnlyPendingTimers());
      expect(
        fields(tree.root).some(node => node.props.value === 'report'),
      ).toBe(true);
      // The floating example draws the field in the header's controls row (the large one in its search row).
      if (id === 'floating') {
        expect(queryByTestID(tree.root, 'header-search-field')).not.toBeNull();
      }
      act(() => tree.unmount());
    });
  },
);
