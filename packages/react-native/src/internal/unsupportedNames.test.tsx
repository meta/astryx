// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Names the package does not take are refused loudly: in development, a value of a public type that carries one of them
 * (platform/src/unsupportedNames.generated.ts) reports it once with `console.error`, naming what to use instead. A source
 * that still takes the names reports none. scripts/unsupported-names.test.mjs
 * type-checks the same names and checks that each type is read where the package takes it.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import {
  reportUnsupportedCall,
  reportUnsupportedNames,
  reportUnsupportedValues,
  reportsUnsupportedNames,
  resetUnsupportedNamesForTesting,
} from '../../platform/src/unsupportedNames';
import {
  UNSUPPORTED_MEMBERS,
  UNSUPPORTED_VALUES,
} from '../../platform/src/unsupportedNames.generated';
import {AstryxAppRoot} from '../platform/AppRoot';

/** Whether this source still takes the names. */
let takesNames = false;

let error: jest.SpyInstance;
beforeEach(() => {
  resetUnsupportedNamesForTesting();
  error = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  error.mockRestore();
});

const members = Object.entries(UNSUPPORTED_MEMBERS).flatMap(([type, names]) =>
  Object.entries(names).map(([name, instead]) => ({type, name, instead})),
);
const values = Object.entries(UNSUPPORTED_VALUES).flatMap(([type, byMember]) =>
  Object.entries(byMember).flatMap(([member, list]) =>
    list.map(value => ({type, member, value})),
  ),
);

test('the flavour reports exactly when it no longer takes the names', () => {
  expect(reportsUnsupportedNames()).toBe(!takesNames);
  expect(members.length).toBeGreaterThan(0);
});

describe.each(members)('$type.$name', ({type, name, instead}) => {
  test(
    takesNames ? 'is taken: no report' : 'reports once, naming what to use',
    () => {
      reportUnsupportedNames(type, {[name]: true});
      reportUnsupportedNames(type, {[name]: true});
      if (takesNames) {
        expect(error).not.toHaveBeenCalled();
        return;
      }
      expect(error).toHaveBeenCalledTimes(1);
      const message = String(error.mock.calls[0]?.[0]);
      expect(message).toContain(`${type} has no \`${name}\``);
      if (instead) {
        expect(message).toContain(instead);
      }
    },
  );
});

describe.each(values)('$type.$member = $value', ({type, member, value}) => {
  test(takesNames ? 'is taken: no report' : 'reports once', () => {
    reportUnsupportedValues(type, {[member]: value});
    reportUnsupportedValues(type, {[member]: value});
    expect(error).toHaveBeenCalledTimes(takesNames ? 0 : 1);
  });
});

test('an undefined value passes nothing', () => {
  const [first] = members;
  reportUnsupportedNames(first!.type, {[first!.name]: undefined});
  expect(error).not.toHaveBeenCalled();
});

test('a call form reports once', () => {
  reportUnsupportedCall('Example.call', 'Pass one options object.');
  reportUnsupportedCall('Example.call', 'Pass one options object.');
  expect(error).toHaveBeenCalledTimes(takesNames ? 0 : 1);
});

test('the app root reports a slot it does not take, and still renders its children', () => {
  const Wrapper = ({children}: {children?: React.ReactNode}) => <>{children}</>;
  const props = {native: Wrapper} as unknown as React.ComponentProps<
    typeof AstryxAppRoot
  >;
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <AstryxAppRoot {...props}>
        <Text>content</Text>
      </AstryxAppRoot>,
    );
  });
  expect(tree!.root.findByType(Text).props.children).toBe('content');
  const reported = error.mock.calls.some(call =>
    String(call[0]).includes('AstryxAppRootProps has no `native`'),
  );
  expect(reported).toBe(!takesNames);
  act(() => tree!.unmount());
});
