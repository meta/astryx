// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Cross-batch integration tests, kept by the integrator. Each batch tests its own folder without the others;
 * these check the seams between batches that were built in parallel (wave 2: B03 controls ↔ B04 layer root; wave 3:
 * shared contexts moved to src/internal so earlier and sibling batches read them; wave 5: B17's SideNavHeading provides
 * B18's nav-heading close context).
 * They live under B00's src/examples (every batch may import from here and check-batch allows it) so that no
 * component batch gains a dependency on another just for a test. They check what the views set, not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme, themedElement} from '../../test/render';
import {expectAccessible} from '../../test/a11y';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {flattenedStyle} from '../../test/render';
import {Button} from '../Button/Button';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {Dialog} from '../Dialog/Dialog';
import {Drawer} from '../Drawer/Drawer';
import {Layout} from '../Layout/Layout';
import {LayoutHeader} from '../Layout/LayoutHeader';
import {Section} from '../Section/Section';
import {useAstryx} from '../theme/useAstryx';
import {FieldLabel} from '../Field/FieldLabel';
import {FormLayout} from '../FormLayout/FormLayout';
import {InputGroup} from '../InputGroup/InputGroup';
import {TextInput} from '../TextInput/TextInput';
import {Selector} from '../Selector/Selector';
import {MultiSelector} from '../MultiSelector/MultiSelector';
import {ComplexSelector} from '../ComplexSelector/ComplexSelector';
import {Typeahead} from '../Typeahead/Typeahead';
import {DateRangeInput} from '../DateRangeInput/DateRangeInput';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {peopleSource} from '../Typeahead/internal/samples';
import {IconButton} from '../IconButton/IconButton';
import {LayerProvider, useLayer} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import {Popover} from '../Popover/Popover';
import {SideNavHeading} from '../SideNav/SideNavHeading';
import {NavHeadingMenu} from '../NavMenu/NavHeadingMenu';
import {NavHeadingMenuItem} from '../NavMenu/NavHeadingMenuItem';
import {LinkContext} from '../internal/link';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

function stubWindowRect(
  node: ReactTestInstance,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(x, y, width, height);
}

/** The composite Pressable carrying `testID` (its host View holds responder handlers, not onLongPress). */
function pressable(root: ReactTestInstance, testID: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === testID &&
      typeof node.props.onLongPress === 'function',
  );
}

function mountInLayer(
  control: React.ReactElement,
  id: string,
): ReactTestRenderer {
  const tree = renderWithTheme(
    <InsetsProvider insets={{top: 0, right: 0, bottom: 0, left: 0}}>
      <LayerProvider>{control}</LayerProvider>
    </InsetsProvider>,
  );
  const host = findByTestID(tree.root, 'astryx-layer-host');
  stubWindowRect(host, 0, 0, 400, 800);
  act(() =>
    host.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 800}},
    }),
  );
  stubWindowRect(findByTestID(tree.root, id), 100, 300, 120, 44);
  return tree;
}

describe('wave 2: B03 controls reach B04’s tooltip surface through LayerProvider', () => {
  it('Button that can act: its tooltip is the hint only — no long press, so a hold fires on release as without one (rules.md R3, R9)', () => {
    const onClick = jest.fn();
    const tree = mountInLayer(
      <Button
        id="save"
        label="Save"
        tooltip="Saves a draft"
        onClick={onClick}
      />,
      'save',
    );
    expect(
      tree.root.findAll(node => typeof node.props.onLongPress === 'function'),
    ).toHaveLength(0);
    expect(findByTestID(tree.root, 'save').props.accessibilityHint).toBe(
      'Saves a draft',
    );
    expect(queryByTestID(tree.root, 'astryx-tooltip-host-surface')).toBeNull();
  });

  it('a busy Button with a tooltip: a long press draws it in the layer host; release hides it; onClick does not fire', () => {
    const onClick = jest.fn();
    const tree = mountInLayer(
      <Button
        id="save"
        label="Save"
        tooltip="Saves a draft"
        isLoading
        onClick={onClick}
      />,
      'save',
    );
    const button = pressable(tree.root, 'save');
    expect(queryByTestID(tree.root, 'astryx-tooltip-host-surface')).toBeNull();
    act(() => button.props.onLongPress());
    const host = findByTestID(tree.root, 'astryx-layer-host');
    const surface = findByTestID(host, 'astryx-tooltip-host-surface');
    expect(findByText(surface, 'Saves a draft')).toBeTruthy();
    act(() => button.props.onPressOut());
    expect(queryByTestID(tree.root, 'astryx-tooltip-host-surface')).toBeNull();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('a disabled Button with a tooltip still shows it on a long press', () => {
    const tree = mountInLayer(
      <Button
        id="save"
        label="Save"
        tooltip="Nothing to save yet"
        isDisabled
      />,
      'save',
    );
    act(() => pressable(tree.root, 'save').props.onLongPress());
    expect(
      findByText(
        findByTestID(tree.root, 'astryx-tooltip-host-surface'),
        'Nothing to save yet',
      ),
    ).toBeTruthy();
  });

  it('IconButton: the same path, through the shared ButtonFrame (disabled: nothing competes with the hold)', () => {
    const tree = mountInLayer(
      <IconButton
        id="close"
        label="Close"
        icon="close"
        tooltip="Close the panel"
        isDisabled
      />,
      'close',
    );
    act(() => pressable(tree.root, 'close').props.onLongPress());
    expect(
      findByText(
        findByTestID(tree.root, 'astryx-tooltip-host-surface'),
        'Close the panel',
      ),
    ).toBeTruthy();
    act(() => pressable(tree.root, 'close').props.onPressOut());
    expect(queryByTestID(tree.root, 'astryx-tooltip-host-surface')).toBeNull();
  });

  it('unmounting a Button while its tooltip shows removes the surface', () => {
    // A presented marker layer proves the LayerProvider stays mounted across the update (its state survives).
    function Toggle({show}: {show: boolean}) {
      const layer = useLayer();
      React.useEffect(
        () =>
          layer.present('marker', () => <Text testID="layer-marker">m</Text>),
        [layer],
      );
      return show ? (
        <Button id="save" label="Save" tooltip="Saves a draft" isDisabled />
      ) : null;
    }
    const tree = mountInLayer(<Toggle show />, 'save');
    act(() => pressable(tree.root, 'save').props.onLongPress());
    expect(
      queryByTestID(tree.root, 'astryx-tooltip-host-surface'),
    ).not.toBeNull();
    act(() =>
      tree.update(
        themedElement(
          <InsetsProvider insets={{top: 0, right: 0, bottom: 0, left: 0}}>
            <LayerProvider>
              <Toggle show={false} />
            </LayerProvider>
          </InsetsProvider>,
        ),
      ),
    );
    expect(queryByTestID(tree.root, 'astryx-tooltip-host-surface')).toBeNull();
    expect(queryByTestID(tree.root, 'layer-marker')).not.toBeNull();
  });
});

describe('wave 3: connected groups (src/internal/connectedGroup) reach B03 buttons', () => {
  const radii = (style: Record<string, unknown>) => [
    style.borderTopStartRadius,
    style.borderTopEndRadius,
    style.borderBottomStartRadius,
    style.borderBottomEndRadius,
  ];

  it('ButtonGroup isDisabled disables Button and IconButton members: no press, disabled state', () => {
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <ButtonGroup label="Edit" isDisabled>
        <Button id="copy" label="Copy" onClick={onClick} />
        <IconButton id="more" label="More" icon="close" onClick={onClick} />
      </ButtonGroup>,
    );
    for (const id of ['copy', 'more']) {
      const member = findByTestID(tree.root, id);
      expectAccessible(member, {state: {disabled: true}});
      press(member);
    }
    expect(onClick).not.toHaveBeenCalled();
  });

  it('ButtonGroup squares the corners Button members share; the outer corners keep the radius', () => {
    const tree = renderWithTheme(
      <ButtonGroup label="Edit">
        <Button id="a" label="Copy" />
        <Button id="b" label="Cut" />
        <IconButton id="c" label="More" icon="close" />
      </ButtonGroup>,
    );
    expect(radii(flattenedStyle(findByTestID(tree.root, 'a')))).toEqual([
      undefined,
      0,
      undefined,
      0,
    ]);
    expect(radii(flattenedStyle(findByTestID(tree.root, 'b')))).toEqual([
      0, 0, 0, 0,
    ]);
    expect(radii(flattenedStyle(findByTestID(tree.root, 'c')))).toEqual([
      0,
      undefined,
      0,
      undefined,
    ]);
    expect(
      flattenedStyle(findByTestID(tree.root, 'a')).borderRadius,
    ).toBeGreaterThan(0);
  });

  it('a Button outside any group keeps its own corners', () => {
    const tree = renderWithTheme(
      <Button id="a" label="Copy" elevation="low" />,
    );
    const style = flattenedStyle(findByTestID(tree.root, 'a'));
    expect(radii(style)).toEqual([undefined, undefined, undefined, undefined]);
    expect(style.borderRadius).toBeGreaterThan(0);
    expect(style.boxShadow).toBeDefined();
  });

  it('InputGroup: Button addons drop their border, radius and shadow and disable with the group; the field clear button is no addon', () => {
    const onClick = jest.fn();
    const group = (isDisabled: boolean) => (
      <InputGroup label="Search" isDisabled={isDisabled}>
        <TextInput label="Query" value="atlas" onChange={() => {}} hasClear />
        <Button
          id="go"
          label="Go"
          variant="secondary"
          elevation="low"
          onClick={onClick}
        />
      </InputGroup>
    );
    const tree = renderWithTheme(group(false));
    const addon = flattenedStyle(findByTestID(tree.root, 'go'));
    expect(addon.borderRadius).toBe(0);
    expect(addon.borderWidth).toBe(0);
    expect(addon.boxShadow).toBeUndefined();
    const clear = tree.root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Clear, Query',
    );
    expect(flattenedStyle(clear).borderRadius).toBeGreaterThan(0);
    const disabled = renderWithTheme(group(true));
    expectAccessible(findByTestID(disabled.root, 'go'), {
      state: {disabled: true},
    });
    press(findByTestID(disabled.root, 'go'));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('wave 3: FormLayout (src/internal/formLayout) reaches the B07 field shell', () => {
  const field = (
    props: Partial<React.ComponentProps<typeof TextInput>> = {},
  ) => (
    <TextInput id="name" label="Name" value="" onChange={() => {}} {...props} />
  );
  const inputOf = (root: ReactTestInstance) =>
    root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel !== undefined &&
        node.props.onChangeText !== undefined,
    );
  const hasText = (root: ReactTestInstance, words: string) =>
    root.findAll(
      node => typeof node.type === 'string' && node.props.children === words,
    ).length > 0;

  it('horizontal-labels with room puts the label beside the control; vertical keeps it on top', () => {
    const beside = renderWithTheme(
      <FormLayout direction="horizontal-labels">{field()}</FormLayout>,
    );
    const row = beside.root.find(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).flexDirection === 'row' &&
        hasText(node, 'Name') &&
        node.findAll(inner => inner.props.onChangeText !== undefined).length >
          0,
    );
    expect(row).toBeTruthy();
    const stacked = renderWithTheme(
      <FormLayout direction="vertical">{field()}</FormLayout>,
    );
    expect(
      stacked.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).flexBasis === '33%',
      ),
    ).toHaveLength(0);
    expect(
      beside.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).flexBasis === '33%',
      ).length,
    ).toBeGreaterThan(0);
  });

  it("defaultOptionality 'required': fields are required unless optional; only the optional word shows", () => {
    const tree = renderWithTheme(
      <FormLayout defaultOptionality="required">
        {field()}
        <FieldLabel label="Nickname" isOptional />
      </FormLayout>,
    );
    expect(inputOf(tree.root).props.accessibilityLabel).toBe('Name, required');
    expect(hasText(tree.root, 'required')).toBe(false);
    expect(hasText(tree.root, 'optional')).toBe(true);
  });

  it("defaultOptionality 'optional': only a required field is marked", () => {
    const tree = renderWithTheme(
      <FormLayout defaultOptionality="optional">
        {field({isOptional: true})}
        <FieldLabel label="Email" isRequired />
      </FormLayout>,
    );
    expect(inputOf(tree.root).props.accessibilityLabel).toBe('Name');
    expect(hasText(tree.root, 'optional')).toBe(false);
    expect(hasText(tree.root, 'required')).toBe(true);
  });

  it('outside a FormLayout a field shows whichever word it sets', () => {
    const tree = renderWithTheme(field({isOptional: true}));
    expect(hasText(tree.root, 'optional')).toBe(true);
  });
});

describe('wave 3: dialog surfaces provide the container inset (src/internal/containerInset) a Layout reads', () => {
  function SpaceProbe({
    onValue,
  }: {
    onValue: (s4: number, s2: number, s6: number) => void;
  }) {
    const {tokens} = useAstryx();
    onValue(tokens.space.s4, tokens.space.s2, tokens.space.s6);
    return null;
  }
  const headerPadding = (
    surface: (layout: React.ReactElement) => React.ReactElement,
  ) => {
    let space = {s4: 0, s2: 0, s6: 0};
    const layout = <Layout header={<LayoutHeader id="h" />} />;
    const tree = renderWithTheme(
      <Section padding={6}>
        <SpaceProbe onValue={(s4, s2, s6) => (space = {s4, s2, s6})} />
        {surface(layout)}
      </Section>,
    );
    return {
      padding: flattenedStyle(findByTestID(tree.root, 'h')).padding,
      space,
    };
  };

  it("a Layout without padding inside a Section uses the Section's padding (baseline)", () => {
    const {padding, space} = headerPadding(layout => layout);
    expect(padding).toBe(space.s6);
  });

  it("Dialog: its container inset (step 4) replaces the outer Section's padding", () => {
    const {padding, space} = headerPadding(layout => (
      <Dialog isOpen onOpenChange={() => {}}>
        {layout}
      </Dialog>
    ));
    expect(padding).toBe(space.s4);
  });

  it('Drawer and BottomSheet: their padding step, else 4', () => {
    const drawer = headerPadding(layout => (
      <Drawer isOpen onOpenChange={() => {}} label="Filters" padding={2}>
        {layout}
      </Drawer>
    ));
    expect(drawer.padding).toBe(drawer.space.s2);
    const sheet = headerPadding(layout => (
      <BottomSheet isOpen onOpenChange={() => {}} label="Share">
        {layout}
      </BottomSheet>
    ));
    expect(sheet.padding).toBe(sheet.space.s4);
  });
});

describe('wave 4: selector family and Typeahead report focus to InputGroup (src/InputGroup/internal/context)', () => {
  const FRUIT = [
    {value: 'apple', label: 'Apple'},
    {value: 'orange', label: 'Orange'},
  ];
  const ringColor = (tree: ReactTestRenderer) =>
    flattenedStyle(findByTestID(tree.root, 'g')).outlineColor;
  /** The selector's control box: the Pressable component around the trigger element. */
  function box(tree: ReactTestRenderer): ReactTestInstance {
    for (
      let node = findByTestID(tree.root, 'f').parent;
      node;
      node = node.parent
    ) {
      if (
        typeof node.type !== 'string' &&
        'onLongPress' in node.props &&
        'hitSlop' in node.props
      )
        return node;
    }
    throw new Error('no control box');
  }
  const mounted: ReactTestRenderer[] = [];
  const mount = (member: React.ReactElement) => {
    const tree = renderWithTheme(
      <InputGroup id="g" label="Filter">
        {member}
        <Button label="Go" />
      </InputGroup>,
    );
    mounted.push(tree);
    return tree;
  };
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it.each([
    [
      'Selector',
      <Selector
        key="s"
        id="f"
        label="Fruit"
        options={FRUIT}
        onChange={() => undefined}
      />,
    ],
    [
      'MultiSelector',
      <MultiSelector
        key="m"
        id="f"
        label="Fruit"
        options={FRUIT}
        value={[]}
        onChange={() => undefined}
      />,
    ],
    [
      'ComplexSelector',
      <ComplexSelector
        key="c"
        id="f"
        label="Fruit"
        value=""
        onChange={() => undefined}>
        <Text>Panel</Text>
      </ComplexSelector>,
    ],
  ])(
    '%s: the group draws its focus ring while the picker is open and clears it on close',
    (_name, member) => {
      const tree = mount(member);
      const tokens = neutralTheme.light;
      expect(ringColor(tree)).toBeUndefined();
      act(() => box(tree).props.onPress?.());
      expect(ringColor(tree)).toBe(tokens.focus.outlineColor);
      act(() => box(tree).props.onPress?.());
      expect(ringColor(tree)).toBeUndefined();
    },
  );

  it('DateRangeInput: the group draws its focus ring while its sheet is open', () => {
    const tree = mount(
      <DateRangeInput
        id="f"
        label="Period"
        value={{start: '', end: ''}}
        onChange={() => undefined}
      />,
    );
    expect(ringColor(tree)).toBeUndefined();
    press(findByTestID(tree.root, 'f'));
    expect(ringColor(tree)).toBe(neutralTheme.light.focus.outlineColor);
  });

  it('Typeahead: the group draws its focus ring while the input has focus; unmounting a focused member clears it', () => {
    const tokens = neutralTheme.light;
    const tree = mount(
      <Typeahead
        id="f"
        label="Owner"
        searchSource={peopleSource}
        value={null}
        onChange={() => undefined}
        debounceMs={0}
      />,
    );
    act(() => findByTestID(tree.root, 'f').props.onFocus({nativeEvent: {}}));
    expect(ringColor(tree)).toBe(tokens.focus.outlineColor);
    act(() => findByTestID(tree.root, 'f').props.onBlur({nativeEvent: {}}));
    expect(ringColor(tree)).toBeUndefined();
    act(() => findByTestID(tree.root, 'f').props.onFocus({nativeEvent: {}}));
    act(() =>
      tree.update(
        themedElement(
          <InputGroup id="g" label="Filter">
            <Button label="Go" />
          </InputGroup>,
        ),
      ),
    );
    expect(ringColor(tree)).toBeUndefined();
  });
});

describe('wave 5: SideNavHeading (B17) provides the nav-heading close context (src/internal/navHeadingClose) to NavHeadingMenu (B18)', () => {
  const mounted: ReactTestRenderer[] = [];
  afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));
  const mount = (node: React.ReactElement) => {
    const tree = renderWithTheme(node);
    mounted.push(tree);
    return tree;
  };
  const menu = (onClick: () => void) => (
    <NavHeadingMenu>
      <NavHeadingMenuItem id="row" label="Switch workspace" onClick={onClick} />
    </NavHeadingMenu>
  );
  const open = (tree: ReactTestRenderer) =>
    act(() =>
      (
        tree.root.findByType(Popover).props.onOpenChange as (
          isOpen: boolean,
        ) => void
      )(true),
    );

  it('row trigger (no links): a NavHeadingMenu row runs onClick and closes the popover', () => {
    const onClick = jest.fn();
    const tree = mount(
      <SideNavHeading id="h" heading="Acme Console" menu={menu(onClick)} />,
    );
    open(tree);
    expectAccessible(findByTestID(tree.root, 'h'), {state: {expanded: true}});
    press(findByTestID(tree.root, 'row'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expectAccessible(findByTestID(tree.root, 'h'), {state: {expanded: false}});
    expect(tree.root.findByType(Popover).props.isOpen).toBe(false);
  });

  it('chevron trigger (with a link): a row navigates through LinkProvider and closes the popover', () => {
    const openURL = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        <SideNavHeading
          id="h"
          heading="Acme Console"
          headingHref="https://example.com/"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem
                id="row"
                label="Settings"
                href="https://example.com/settings"
              />
            </NavHeadingMenu>
          }
        />
      </LinkContext.Provider>,
    );
    open(tree);
    expect(tree.root.findByType(Popover).props.isOpen).toBe(true);
    press(findByTestID(tree.root, 'row'));
    expect(openURL).toHaveBeenCalledWith('https://example.com/settings');
    expect(tree.root.findByType(Popover).props.isOpen).toBe(false);
  });

  it('other content in the menu does not close it (as in core)', () => {
    const tree = mount(
      <SideNavHeading
        id="h"
        heading="Acme Console"
        menu={<Button id="other" label="Other" />}
      />,
    );
    open(tree);
    press(findByTestID(tree.root, 'other'));
    expect(tree.root.findByType(Popover).props.isOpen).toBe(true);
  });
});
