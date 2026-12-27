// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme component overrides at runtime (DECISIONS I13): rule matching and order, the three layers (theme, nativeTheme,
 * provider `components`), token references per side and media, `{light, dark}` literals, `{currentColor}` fades, font
 * resolution, the disabled rule, ComponentTokenScope, and the merge order inside a component (the component's own
 * styles, then the theme's override, then the caller's `style`). Test-renderer output only.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {act} from 'react-test-renderer';
import renderer from 'react-test-renderer';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {MediaTheme} from './MediaTheme';
import {AstryxProvider} from './AstryxProvider';
import {usePressableOverrides} from './internal/usePressableOverrides';
import {
  ComponentTokenScope,
  NO_OVERRIDES,
  fadeColor,
  resolveOverrides,
  ruleMatches,
  useComponentOverrides,
  type ComponentOverrideStyles,
  type OverrideSelection,
} from './componentOverrides';
import type {
  ComponentOverrideRule,
  ThemeComponentOverrides,
} from './componentOverrideTypes';
import {createFontResolver} from './fonts';
import {defaultTheme} from './generated/defaultTheme';
import {neutralTheme} from './generated/neutralTheme';
import {stoneTheme} from './generated/stoneTheme';
import type {ThemeDefinition} from './generated/Tokens';
import {useAstryx} from './useAstryx';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {TopNavItem} from '../TopNav/TopNavItem';
import {y2kTheme} from './generated/y2kTheme';
import {flattenedStyle} from '../../test/render';

const context = (mode: 'light' | 'dark' = 'light', registry = {}) => ({
  tokens: neutralTheme[mode],
  mode,
  fonts: createFontResolver(registry),
});

function Capture({
  name,
  selection,
  onValue,
}: {
  name: 'Button' | 'Badge' | 'Card' | 'Heading';
  selection: OverrideSelection;
  onValue: (value: ComponentOverrideStyles) => void;
}) {
  onValue(useComponentOverrides(name, selection, {currentColor: '#112233ff'}));
  return null;
}

function capture(
  element: (
    onValue: (value: ComponentOverrideStyles) => void,
  ) => React.ReactElement,
): ComponentOverrideStyles {
  let value: ComponentOverrideStyles = NO_OVERRIDES;
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element(next => (value = next)));
  });
  act(() => tree?.unmount());
  return value;
}

describe('rule matching and order', () => {
  const rules: ComponentOverrideRule[] = [
    {when: {}, root: {borderRadius: 4, borderWidth: 1}},
    {when: {variant: 'secondary'}, root: {borderRadius: 8}},
    {when: {variant: 'secondary', size: 'sm'}, root: {borderRadius: 12}},
    {when: {selected: 'true'}, root: {borderColor: '$color.accent'}},
  ];

  it('applies every matching rule in list order (later wins); a missing selection member never matches', () => {
    expect(
      resolveOverrides(rules, {variant: 'primary'}, context()).root,
    ).toEqual({borderRadius: 4, borderWidth: 1});
    expect(
      resolveOverrides(rules, {variant: 'secondary'}, context()).root,
    ).toEqual({borderRadius: 8, borderWidth: 1});
    expect(
      resolveOverrides(rules, {variant: 'secondary', size: 'sm'}, context())
        .root,
    ).toEqual({borderRadius: 12, borderWidth: 1});
    expect(ruleMatches(rules[3]!, {})).toBe(false);
    expect(ruleMatches(rules[3]!, {selected: true})).toBe(true);
    expect(ruleMatches(rules[3]!, {selected: false})).toBe(false);
    expect(
      resolveOverrides(
        [{when: {variant: 'x'}, root: {borderWidth: 2}}],
        {variant: 'y'},
        context(),
      ),
    ).toBe(NO_OVERRIDES);
  });

  it('resolves token references against the current side, {light, dark} literals per side, and fades currentColor', () => {
    const rule: ComponentOverrideRule = {
      when: {},
      root: {
        backgroundColor: '$color.accent',
        borderColor: {light: '#010203ff', dark: '#040506ff'},
      },
      text: {color: '$color.textGreen'},
    };
    expect(resolveOverrides([rule], {}, context('light')).root).toEqual({
      backgroundColor: neutralTheme.light.color.accent,
      borderColor: '#010203ff',
    });
    expect(resolveOverrides([rule], {}, context('dark')).root).toEqual({
      backgroundColor: neutralTheme.dark.color.accent,
      borderColor: '#040506ff',
    });
    const ring: ComponentOverrideRule = {
      when: {},
      root: {borderColor: {currentColor: 0.3}},
    };
    expect(
      resolveOverrides([ring], {}, context(), {currentColor: '#336699ff'}).root,
    ).toEqual({borderColor: '#3366994d'});
    // The rule's own word colour wins over the component's.
    expect(
      resolveOverrides(
        [ring, {when: {}, text: {color: '#ff0000ff'}}],
        {},
        context(),
        {currentColor: '#336699ff'},
      ).root,
    ).toEqual({borderColor: '#ff00004d'});
    expect(fadeColor('#33669980', 0.5)).toBe('#33669940');
    expect(() =>
      resolveOverrides(
        [{when: {}, root: {borderRadius: '$radius.nope'}}],
        {},
        context(),
      ),
    ).toThrow(/not a token/);
  });

  it('walks a family or weight override through the font registry at the component weight', () => {
    const registry = {Sarina: {400: 'Sarina-Regular'}};
    const family: ComponentOverrideRule = {
      when: {},
      text: {fontFamily: ['Sarina', 'cursive']},
    };
    expect(
      resolveOverrides([family], {}, context('light', registry), {
        fontWeight: 700,
      }).text,
    ).toMatchObject({fontFamily: 'Sarina-Regular'});
    // An unregistered family falls to the system face at the requested weight (no family name leaks through).
    expect(
      resolveOverrides([family], {}, context('light', {}), {fontWeight: 700})
        .text,
    ).toEqual({fontWeight: '700'});
    const weight: ComponentOverrideRule = {
      when: {},
      text: {fontWeight: '$font.weight.medium'},
    };
    expect(
      resolveOverrides([weight], {}, context('light', {}), {}).text,
    ).toEqual({fontWeight: `${neutralTheme.light.font.weight.medium}`});
  });

  it('disabled keeps the component fill and ink but still applies shape and border colour', () => {
    const rule: ComponentOverrideRule = {
      when: {},
      root: {
        backgroundColor: '#ff0000ff',
        borderColor: '#00ff00ff',
        borderRadius: 0,
      },
      text: {color: '#0000ffff'},
    };
    expect(resolveOverrides([rule], {disabled: true}, context())).toMatchObject(
      {root: {borderColor: '#00ff00ff', borderRadius: 0}, text: undefined},
    );
  });

  it('builds a scope token patch for descendants', () => {
    const rule: ComponentOverrideRule = {
      when: {},
      scope: {
        'color.textPrimary': '$color.textBlue',
        'color.textSecondary': '#123456ff',
      },
    };
    expect(resolveOverrides([rule], {}, context()).scope).toEqual({
      color: {
        textPrimary: neutralTheme.light.color.textBlue,
        textSecondary: '#123456ff',
      },
    });
  });
});

describe('layers', () => {
  const theme: ThemeDefinition = {
    ...defaultTheme,
    components: {Button: [{when: {}, root: {borderRadius: 1, borderWidth: 1}}]},
  };
  const nativeLayer: ThemeComponentOverrides = {
    Button: [{when: {}, root: {borderRadius: 2}}],
  };
  const providerLayer: ThemeComponentOverrides = {
    Button: [{when: {variant: 'ghost'}, root: {borderRadius: 3}}],
  };

  it('theme, then nativeTheme.components, then the provider components (later wins); nested providers inherit', () => {
    const value = (
      selection: OverrideSelection,
      layers: {nativeTheme?: boolean; components?: boolean},
    ) =>
      capture(onValue => (
        <AstryxProvider
          theme={theme}
          {...(layers.nativeTheme
            ? {nativeTheme: {components: nativeLayer}}
            : null)}
          {...(layers.components ? {components: providerLayer} : null)}>
          <AstryxProvider mode="dark">
            <Capture name="Button" selection={selection} onValue={onValue} />
          </AstryxProvider>
        </AstryxProvider>
      )).root;
    expect(value({variant: 'ghost'}, {})).toEqual({
      borderRadius: 1,
      borderWidth: 1,
    });
    expect(value({variant: 'ghost'}, {nativeTheme: true})).toEqual({
      borderRadius: 2,
      borderWidth: 1,
    });
    expect(
      value({variant: 'ghost'}, {nativeTheme: true, components: true}),
    ).toEqual({borderRadius: 3, borderWidth: 1});
    expect(
      value({variant: 'primary'}, {nativeTheme: true, components: true}),
    ).toEqual({borderRadius: 2, borderWidth: 1});
  });

  it("a theme's override does not reach another theme", () => {
    const under = (definition: ThemeDefinition) =>
      capture(onValue => (
        <AstryxProvider theme={definition}>
          <Capture
            name="Button"
            selection={{variant: 'primary'}}
            onValue={onValue}
          />
        </AstryxProvider>
      )).root;
    expect(under(stoneTheme)).toEqual({
      borderRadius: stoneTheme.light.radius.full,
    });
    expect(under(neutralTheme)).toBeUndefined();
    expect(under(defaultTheme)).toBeUndefined();
  });

  it('token references follow a MediaTheme side', () => {
    const theme2: ThemeDefinition = {
      ...neutralTheme,
      components: {
        Badge: [{when: {}, root: {backgroundColor: '$color.textPrimary'}}],
      },
    };
    const value = capture(onValue => (
      <AstryxProvider theme={theme2} mode="light">
        <MediaTheme mode="dark">
          <Capture name="Badge" selection={{}} onValue={onValue} />
        </MediaTheme>
      </AstryxProvider>
    ));
    expect(value.root?.backgroundColor).not.toBe(
      neutralTheme.light.color.textPrimary,
    );
  });
});

describe('ComponentTokenScope', () => {
  function Words() {
    const a = useAstryx();
    return (
      <RNText testID="w" style={{color: a.tokens.color.textPrimary}}>
        x
      </RNText>
    );
  }
  it('patches the tokens its descendants read and nothing above it', () => {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={neutralTheme} mode="light">
          <View>
            <ComponentTokenScope
              tokens={{
                color: {textPrimary: neutralTheme.light.color.textBlue},
              }}>
              <Words />
            </ComponentTokenScope>
          </View>
        </AstryxProvider>,
      );
    });
    expect(flattenedStyle(tree!.root.findByProps({testID: 'w'}))).toMatchObject(
      {color: neutralTheme.light.color.textBlue},
    );
    act(() => tree?.unmount());
  });
});

describe('merge order inside a component (Button)', () => {
  function render(
    element: React.ReactElement,
    theme: ThemeDefinition,
    components?: ThemeComponentOverrides,
  ) {
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider
          theme={theme}
          mode="light"
          textScaleOverride={1}
          {...(components ? {components} : null)}>
          {element}
        </AstryxProvider>,
      );
    });
    const host = tree!.root.findAll(
      node => typeof node.type === 'string' && node.props.testID === 'b',
    )[0]!;
    const style = flattenedStyle(host);
    act(() => tree?.unmount());
    return style;
  }

  it("the theme's override comes after the component's own styles and before the base-target style", () => {
    // Stone: own radius.element is replaced by the theme's pill; the 1.5 dp secondary border joins the own fill table.
    const own = render(
      <Button id="b" label="Save" variant="secondary" />,
      defaultTheme,
    );
    expect(own.borderRadius).toBe(defaultTheme.light.radius.element);
    const themed = render(
      <Button id="b" label="Save" variant="secondary" />,
      stoneTheme,
    );
    expect(themed).toMatchObject({
      borderRadius: stoneTheme.light.radius.full,
      borderWidth: 1.5,
      backgroundColor: 'transparent',
      borderColor: stoneTheme.light.color.borderEmphasized,
    });
    // The base-target style (`isHidden` → display none) still comes after the theme.
    expect(
      render(
        <Button id="b" label="Save" variant="secondary" isHidden />,
        stoneTheme,
      ),
    ).toMatchObject({
      display: 'none',
      borderRadius: stoneTheme.light.radius.full,
    });
    // The provider's components layer wins over the theme.
    expect(
      render(<Button id="b" label="Save" variant="secondary" />, stoneTheme, {
        Button: [{when: {}, root: {borderRadius: 5}}],
      }).borderRadius,
    ).toBe(5);
  });
});

describe('pressed rules on the press controls', () => {
  const components: ThemeComponentOverrides = {
    Button: [
      {when: {}, root: {borderRadius: 3}, text: {color: '#111111ff'}},
      {
        when: {pressed: 'true'},
        root: {borderRadius: 9},
        text: {color: '#222222ff'},
      },
    ],
  };
  const touch = () => ({
    nativeEvent: {
      changedTouches: [],
      touches: [],
      identifier: 1,
      pageX: 4,
      pageY: 4,
      target: 1,
      timestamp: 0,
    },
    currentTarget: {measure: () => {}},
    target: 1,
    persist: () => {},
  });

  function mount(
    element: React.ReactElement,
    overrides: ThemeComponentOverrides = components,
    theme: ThemeDefinition = defaultTheme,
  ) {
    const wrap = (child: React.ReactElement) => (
      <AstryxProvider theme={theme} mode="light" components={overrides}>
        {child}
      </AstryxProvider>
    );
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(wrap(element));
    });
    const host = () =>
      tree.root.findAll(
        node => typeof node.type === 'string' && node.props.testID === 'b',
      )[0]!;
    return {
      look: () => ({
        radius: flattenedStyle(host()).borderRadius,
        ink: tree.root
          .findAllByType(RNText)
          .map(node => flattenedStyle(node).color)[0],
      }),
      press: () => act(() => host().props.onResponderGrant(touch())),
      release: () =>
        act(() => {
          host().props.onResponderRelease(touch());
          jest.runOnlyPendingTimers();
        }),
      update: (next: React.ReactElement) => act(() => tree.update(wrap(next))),
      unmount: () => act(() => tree.unmount()),
    };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const rest = {radius: 3, ink: '#111111ff'};
  const down = {radius: 9, ink: '#222222ff'};

  it.each([
    ['Button', <Button key="b" id="b" label="Save" />],
    ['ToggleButton', <ToggleButton key="t" id="b" label="Bold" />],
    [
      'ToggleButton that is on',
      <ToggleButton key="o" id="b" label="Bold" isPressed />,
    ],
  ])('%s draws them while a finger is down', (_, element) => {
    const view = mount(element);
    expect(view.look()).toEqual(rest);
    view.press();
    expect(view.look()).toEqual(down);
    view.release();
    expect(view.look()).toEqual(rest);
    view.unmount();
  });

  it('IconButton draws them while a finger is down', () => {
    const view = mount(<IconButton id="b" label="Close" icon="close" />);
    view.press();
    expect(view.look().radius).toBe(9);
    view.release();
    expect(view.look().radius).toBe(3);
    view.unmount();
  });

  it('TopNavItem swaps its resting rule for its pressed one', () => {
    const view = mount(<TopNavItem id="b" label="Home" href="/" />, {
      TopNavItem: [
        {
          when: {pressed: 'false'},
          root: {borderRadius: 7},
          text: {color: '#111111ff'},
        },
        {when: {pressed: 'true'}, text: {color: '#222222ff'}},
      ],
    });
    expect(view.look()).toEqual({radius: 7, ink: '#111111ff'});
    view.press();
    expect(view.look().radius).not.toBe(7);
    expect(view.look().ink).toBe('#222222ff');
    view.unmount();
  });

  it('a button that turns busy or disabled while pressed goes back to rest', () => {
    const view = mount(<Button id="b" label="Save" />);
    view.press();
    view.update(<Button id="b" label="Save" isLoading />);
    expect(view.look().radius).toBe(3);
    view.update(<Button id="b" label="Save" isDisabled />);
    expect(view.look().radius).toBe(3);
    view.unmount();
  });

  it('a press re-renders the control only when a rule reads `pressed`', () => {
    const pressRenders = (overrides: ThemeComponentOverrides) => {
      let renders = 0;
      let pressIn = () => {};
      function Probe() {
        renders += 1;
        pressIn = usePressableOverrides('Button', {}, {}, false).onPressIn;
        return null;
      }
      const view = mount(<Probe />, overrides);
      const before = renders;
      act(() => pressIn());
      view.unmount();
      return renders - before;
    };
    expect(pressRenders({Button: [{when: {}, root: {borderRadius: 3}}]})).toBe(
      0,
    );
    expect(pressRenders(components)).toBe(1);
  });

  describe('the development warning', () => {
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => warn.mockRestore());

    it('names a member the component never gives, once', () => {
      const overrides: ThemeComponentOverrides = {
        Button: [{when: {hovered: 'true'}, root: {borderRadius: 1}}],
      };
      mount(<Button id="b" label="Save" />, overrides).unmount();
      mount(<Button id="b" label="Save" />, overrides).unmount();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toBe(
        "Button: a theme component override has `when: {hovered: 'true'}`, which never applies: Button rules can match variant, size, disabled, pressed.",
      );
    });

    it('says nothing for `pressed` rules on a Button or a TopNavItem', () => {
      mount(<Button id="b" label="Save" />).unmount();
      mount(
        <TopNavItem id="b" label="Home" href="/" isSelected />,
        {},
        y2kTheme,
      ).unmount();
      expect(warn).not.toHaveBeenCalled();
    });
  });
});
