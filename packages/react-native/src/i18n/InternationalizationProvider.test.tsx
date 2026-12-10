// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InternationalizationProvider. These tests check what the context holds and the view tree, not what
 * VoiceOver or TalkBack read.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {useAstryx} from '../theme/useAstryx';
import {InternationalizationProvider} from './InternationalizationProvider';
import {INTERNATIONALIZATION_PROVIDER_CONTRACT} from './InternationalizationProvider.contract';
import {examples} from './InternationalizationProvider.examples';
import {StringsSample} from './internal/StringsSample';
import {useStrings, type Strings} from './strings';

function under(node: (probe: React.ReactElement) => React.ReactElement): {
  strings: Strings;
  isRTL: boolean;
} {
  let value: {strings: Strings; isRTL: boolean} | undefined;
  function Probe() {
    value = {strings: useStrings(), isRTL: useAstryx().isRTL};
    return null;
  }
  renderWithTheme(node(<Probe />));
  return value as {strings: Strings; isRTL: boolean};
}

describe('InternationalizationProvider', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: locale is required; dir is ltr | rtl', () => {
    expect(INTERNATIONALIZATION_PROVIDER_CONTRACT.core.locale?.required).toBe(
      true,
    );
    expect(INTERNATIONALIZATION_PROVIDER_CONTRACT.core.dir?.values).toEqual([
      'ltr',
      'rtl',
    ]);
  });

  it('sets the locale, merges messages and overrides with regional → language → en-US fallback', () => {
    const {strings} = under(p => (
      <InternationalizationProvider
        locale="pt-BR"
        messages={{pt: {close: 'Fechar', clear: 'Limpar'}}}
        overrides={{'pt-BR': {clear: 'Apagar'}}}>
        {p}
      </InternationalizationProvider>
    ));
    expect(strings).toMatchObject({
      locale: 'pt-BR',
      close: 'Fechar',
      clear: 'Apagar',
      selected: 'selected',
    });
  });

  it('direction: dir wins, else the locale’s', () => {
    expect(
      under(p => (
        <InternationalizationProvider locale="ar">
          {p}
        </InternationalizationProvider>
      )).isRTL,
    ).toBe(true);
    expect(
      under(p => (
        <InternationalizationProvider locale="ar" dir="ltr">
          {p}
        </InternationalizationProvider>
      )).isRTL,
    ).toBe(false);
    expect(
      under(p => (
        <InternationalizationProvider locale="en" dir="rtl">
          {p}
        </InternationalizationProvider>
      )).isRTL,
    ).toBe(true);
  });

  it('the nearest provider wins', () => {
    const {strings} = under(p => (
      <InternationalizationProvider
        locale="fr"
        messages={{fr: {close: 'Fermer'}}}>
        <InternationalizationProvider locale="en">
          {p}
        </InternationalizationProvider>
      </InternationalizationProvider>
    ));
    expect(strings.close).toBe('Close');
  });

  it('id → testID + nativeID; isHidden hides it from layout and accessibility', () => {
    const tree = renderWithTheme(
      <InternationalizationProvider locale="en" id="i" isHidden>
        <Text>a</Text>
      </InternationalizationProvider>,
    );
    const base = findByTestID(tree.root, 'i');
    expect(base.props.nativeID).toBe('i');
    expect(flattenedStyle(base).display).toBe('none');
    expect(base.props.accessibilityElementsHidden).toBe(true);
    expect(findByText(tree.root, 'a')).toBeDefined();
  });

  it('accessibility: adds no focusable element and announces nothing, also on a locale change', () => {
    const tree = renderWithTheme(
      <InternationalizationProvider locale="en">
        <Text accessible>a</Text>
      </InternationalizationProvider>,
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
    act(() =>
      tree.update(
        themedElement(
          <InternationalizationProvider locale="fr">
            <Text accessible>a</Text>
          </InternationalizationProvider>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: the preview reads the theme; renders with no AstryxProvider', () => {
    expectTwoThemes(
      <InternationalizationProvider locale="en">
        <StringsSample />
      </InternationalizationProvider>,
      root =>
        root.findAll(
          node =>
            (node.type as unknown) === 'View' ||
            (node.type as unknown) === 'Text',
        ),
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InternationalizationProvider
          locale="fr-FR"
          messages={{'fr-FR': {close: 'Fermer'}}}>
          <StringsSample />
        </InternationalizationProvider>,
      );
    });
    expect(findByText(tree!.root, 'Fermer')).toBeDefined();
  });
});
