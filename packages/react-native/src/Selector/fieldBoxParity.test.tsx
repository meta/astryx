// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity of the shared field box (docs/parity/web-parity.md; core Field/inputStyles.stylex.ts): the tokens every
 * text-entry field and the selector trigger draw at rest, on focus, with a status and disabled, under two themes.
 * Core: `backgroundSurface` fill, `borderEmphasized` border, `radius.element`, `spacing-2` padding and gap; any focus
 * draws the accent border (a status keeps its own colour) and an inset 2 px `accentMuted` ring; disabled keeps the
 * border (core dims with opacity; this library fills `backgroundMuted`, never opacity).
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {FIELD_FOCUS_RING_WIDTH} from '../Field/Field.styles';
import {InputGroup} from '../InputGroup/InputGroup';
import {NumberInput} from '../NumberInput/NumberInput';
import {TextArea} from '../TextArea/TextArea';
import {TextInput} from '../TextInput/TextInput';
import {AstryxProvider} from '../theme/AstryxProvider';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Selector} from './Selector';

let a: Astryx;
function Probe(): null {
  a = useAstryx();
  return null;
}

const mounted: ReactTestRenderer[] = [];
function mount(
  node: React.ReactElement,
  theme: 'neutral' | 'y2k' | 'butter' = 'neutral',
): ReactTestRenderer {
  const tree = renderWithTheme(
    <>
      {node}
      <Probe />
    </>,
    {theme},
  );
  mounted.push(tree);
  return tree;
}
afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

/** The painted control box: the nearest non-accessible host ancestor of the element with this test id. */
function boxOf(tree: ReactTestRenderer, id: string): ReactTestInstance {
  for (
    let node = findByTestID(tree.root, id).parent;
    node;
    node = node.parent
  ) {
    if (
      typeof node.type === 'string' &&
      node.props.accessible === false &&
      node.props.focusable === false
    ) {
      return node;
    }
  }
  throw new Error('no control box');
}
const focus = (tree: ReactTestRenderer, id: string) =>
  act(() => findByTestID(tree.root, id).props.onFocus({nativeEvent: {}}));
const ring = () => [
  {
    offsetX: 0,
    offsetY: 0,
    blurRadius: 0,
    spreadDistance: FIELD_FOCUS_RING_WIDTH,
    color: a.tokens.color.accentMuted,
    inset: true,
  },
];

const fields = {
  TextInput: () => (
    <TextInput id="f" label="Name" value="" onChange={() => undefined} />
  ),
  TextArea: () => (
    <TextArea id="f" label="Notes" value="" onChange={() => undefined} />
  ),
  NumberInput: () => (
    <NumberInput id="f" label="Count" value={1} onChange={() => undefined} />
  ),
};

describe('field box web parity', () => {
  for (const theme of ['neutral', 'y2k'] as const) {
    for (const [name, render] of Object.entries(fields)) {
      it(`${name} (${theme}): rest draws the surface fill, the emphasized border and core's radius and padding`, () => {
        const tree = mount(render(), theme);
        expect(flattenedStyle(boxOf(tree, 'f'))).toMatchObject({
          backgroundColor: a.tokens.color.backgroundSurface,
          borderColor: a.tokens.color.borderEmphasized,
          borderWidth: a.tokens.size.borderWidth,
          borderRadius: a.tokens.radius.element,
          paddingHorizontal: a.tokens.space.s2,
          gap: a.tokens.space.s2,
        });
      });

      it(`${name} (${theme}): any focus draws the accent border and the inset accent-muted ring`, () => {
        const tree = mount(render(), theme);
        focus(tree, 'f');
        const style = flattenedStyle(boxOf(tree, 'f'));
        expect(style.borderColor).toBe(a.tokens.color.accent);
        expect(style.boxShadow).toEqual(ring());
      });
    }
  }

  it('theme component overrides (I13) still land on top of the box; focus keeps the accent border and the ring', () => {
    // Butter's upstream `text-input` override: the control border colour (borderControl since 0.7.25) and roomier
    // padding, as on the web.
    const tree = mount(
      <TextInput id="f" label="Name" value="" onChange={() => undefined} />,
      'butter',
    );
    expect(flattenedStyle(boxOf(tree, 'f'))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderColor: a.tokens.color.borderControl,
      paddingHorizontal: a.tokens.space.s3,
      paddingVertical: a.tokens.space.s2,
    });
    focus(tree, 'f');
    expect(flattenedStyle(boxOf(tree, 'f'))).toMatchObject({
      borderColor: a.tokens.color.accent,
      boxShadow: ring(),
    });
    const provider = renderWithTheme(
      <AstryxProvider
        components={{
          TextInput: [
            {
              when: {},
              root: {
                backgroundColor: '$color.backgroundMuted',
                borderRadius: '$radius.full',
              },
            },
          ],
        }}>
        <TextInput id="f" label="Name" value="" onChange={() => undefined} />
        <Probe />
      </AstryxProvider>,
    );
    mounted.push(provider);
    expect(flattenedStyle(boxOf(provider, 'f'))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundMuted,
      borderRadius: a.tokens.radius.full,
      borderColor: a.tokens.color.borderEmphasized,
    });
  });

  it('a focused field with a status keeps the status border and adds the ring', () => {
    const tree = mount(
      <TextInput
        id="f"
        label="Name"
        value=""
        onChange={() => undefined}
        status={{type: 'error', message: 'Required'}}
      />,
    );
    focus(tree, 'f');
    const style = flattenedStyle(boxOf(tree, 'f'));
    expect(style.borderColor).toBe(a.tokens.color.borderError);
    expect(style.boxShadow).toEqual(ring());
  });

  it('disabled keeps the emphasized border, fills backgroundMuted, never opacity, and draws no ring', () => {
    const tree = mount(
      <TextInput
        id="f"
        label="Name"
        value="Ada"
        onChange={() => undefined}
        isDisabled
      />,
    );
    const style = flattenedStyle(boxOf(tree, 'f'));
    expect(style).toMatchObject({
      backgroundColor: a.tokens.color.backgroundMuted,
      borderColor: a.tokens.color.borderEmphasized,
    });
    expect(style.opacity).toBeUndefined();
    expect(style.boxShadow).toBeUndefined();
  });

  it('InputGroup: the group frame draws the field box tokens and moves the ring to the row', () => {
    const tree = mount(
      <InputGroup label="Site">
        <TextInput id="f" label="Site" value="" onChange={() => undefined} />
      </InputGroup>,
    );
    /** The group frame: the nearest ancestor of the field box that draws a border. */
    const frame = () => {
      let row: ReactTestInstance | null = boxOf(tree, 'f').parent;
      while (
        row &&
        !((flattenedStyle(row).borderWidth as number | undefined) ?? 0)
      ) {
        row = row.parent;
      }
      return flattenedStyle(row!);
    };
    expect(frame()).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderColor: a.tokens.color.borderEmphasized,
    });
    focus(tree, 'f');
    expect(frame()).toMatchObject({
      borderColor: a.tokens.color.accent,
      boxShadow: ring(),
    });
    expect(flattenedStyle(boxOf(tree, 'f')).boxShadow).toEqual([]);
  });

  it('Selector: the input trigger is the field box; open draws the field focus; secondary draws neither border nor ring', () => {
    const options = [{value: 'a', label: 'A'}];
    const input = mount(
      <Selector
        id="f"
        label="Pick"
        options={options}
        onChange={() => undefined}
      />,
    );
    expect(flattenedStyle(boxOf(input, 'f'))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderColor: a.tokens.color.borderEmphasized,
    });
    const pressable = (tree: ReactTestRenderer) => {
      for (
        let node = findByTestID(tree.root, 'f').parent;
        node;
        node = node.parent
      ) {
        if (
          typeof node.type !== 'string' &&
          'onLongPress' in node.props &&
          'hitSlop' in node.props
        ) {
          return node;
        }
      }
      throw new Error('no trigger box');
    };
    act(() => pressable(input).props.onPress?.());
    expect(flattenedStyle(boxOf(input, 'f'))).toMatchObject({
      borderColor: a.tokens.color.accent,
      boxShadow: ring(),
    });
    const secondary = mount(
      <Selector
        id="f"
        label="Pick"
        options={options}
        onChange={() => undefined}
        variant="secondary"
      />,
    );
    act(() => pressable(secondary).props.onPress?.());
    const style = flattenedStyle(boxOf(secondary, 'f'));
    // Core `triggerSecondary`: `borderWidth: 0` (no border to colour) over the trigger container's `space.s3` inline padding.
    expect(style.borderWidth).toBe(0);
    expect(style.paddingHorizontal).toBe(a.tokens.space.s3);
    expect(style.boxShadow).toBeUndefined();
  });
});
