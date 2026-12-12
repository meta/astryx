// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity token pins for the selector family's own style tables (scripts/parity/map/selectors.ts). These check the
 * values each table hands out (core's tokens), not what a device draws.
 */
import React from 'react';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByText, isHost} from '../../test/tree';
import {CommandPaletteInput} from '../CommandPalette/CommandPaletteInput';
import {useCommandPaletteItemStyles} from '../CommandPalette/CommandPaletteItem.styles';
import {Item} from '../Item/Item';
import {
  ItemInlineInsetContext,
  ItemLabelStyleContext,
} from '../Item/internal/inlineInset';
import {useCommandPaletteStyles} from '../CommandPalette/CommandPalette.styles';
import {useCommandPaletteEmptyStyles} from '../CommandPalette/CommandPaletteEmpty.styles';
import {useCommandPaletteGroupStyles} from '../CommandPalette/CommandPaletteGroup.styles';
import {useCommandPaletteListStyles} from '../CommandPalette/CommandPaletteList.styles';
import {useFileInputStyles} from '../FileInput/FileInput.styles';
import {useMultiSelectorStyles} from '../MultiSelector/MultiSelector.styles';
import {usePowerSearchFilterEditorStyles} from '../PowerSearch/PowerSearchFilterEditor.styles';
import {useTokenizerStyles} from '../Tokenizer/Tokenizer.styles';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Selector} from './Selector';
import {SELECTOR_ROW_DENSITY, useSelectorStyles} from './Selector.styles';

function read<T>(hook: () => T): {value: T; a: Astryx} {
  let value: T | undefined;
  let a: Astryx | undefined;
  function Probe() {
    value = hook();
    a = useAstryx();
    return null;
  }
  renderWithTheme(<Probe />);
  return {value: value!, a: a!};
}

describe('selector family web-parity tokens', () => {
  it('Selector: trigger padding and gap, label-size value words, panel heading and empty message, row density', () => {
    const {value: s, a} = read(useSelectorStyles);
    const sp = a.tokens.space;
    expect(s.variant.input).toMatchObject({paddingHorizontal: sp.s3});
    expect(s.variant.ghost).toMatchObject({
      paddingHorizontal: sp.s3,
      borderWidth: 0,
    });
    expect(s.trigger.gap).toBe(sp.s2);
    expect(s.valueText.fontSize).toBe(textStyle(a, 'label').fontSize);
    expect(s.valueText.fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.normal)
        .fontWeight,
    );
    expect(s.variantText.secondary.fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium)
        .fontWeight,
    );
    expect(s.heading).toMatchObject({
      paddingVertical: sp.s1,
      paddingHorizontal: sp.s2,
    });
    expect(s.empty).toMatchObject({
      padding: sp.s3,
      fontSize: textStyle(a, 'label').fontSize,
    });
    expect(SELECTOR_ROW_DENSITY).toEqual({
      sm: 'balanced',
      md: 'balanced',
      lg: 'balanced',
    });
    expect(s.typeaheadHeading.paddingTop).toBe(sp.s2);
    expect(s.typeaheadEmpty.fontSize).toBe(textStyle(a, 'supporting').fontSize);
  });

  it('option rows: label-size words (medium for MultiSelector and the selected row), MultiSelector sm s1 inline', () => {
    const {value: s, a} = read(useSelectorStyles);
    expect(s.optionLabel.fontSize).toBe(textStyle(a, 'label').fontSize);
    expect(s.optionLabelMedium.fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium)
        .fontWeight,
    );
    expect(s.multiRowSm.paddingHorizontal).toBe(a.tokens.space.s1);
    const tree = renderWithTheme(
      <ItemInlineInsetContext.Provider value={s.multiRowSm}>
        <ItemLabelStyleContext.Provider value={s.optionLabelMedium}>
          <Item label="Row" />
        </ItemLabelStyleContext.Provider>
      </ItemInlineInsetContext.Provider>,
    );
    const words = flattenedStyle(findByText(tree.root, 'Row'));
    expect(words).toMatchObject({
      fontSize: s.optionLabelMedium.fontSize,
      fontWeight: s.optionLabelMedium.fontWeight,
      color: a.tokens.color.textPrimary,
    });
  });

  it('Tokenizer md suggestion rows and CommandPalette row words', () => {
    const tokenizer = read(useTokenizerStyles);
    expect(tokenizer.value.menuRowMd.paddingVertical).toBe(
      tokenizer.a.tokens.space.s1_5,
    );
    const item = read(useCommandPaletteItemStyles);
    expect(item.value.words.fontSize).toBe(textStyle(item.a, 'label').fontSize);
  });

  it('Selector: a ghost trigger draws its value words at the medium weight', () => {
    const {a} = read(useAstryx);
    const tree = renderWithTheme(
      <Selector
        id="g"
        label="Pick"
        placeholder="Choose"
        variant="ghost"
        options={[{value: 'a', label: 'A'}]}
        onChange={() => undefined}
      />,
    );
    expect(flattenedStyle(findByText(tree.root, 'Choose')).fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium)
        .fontWeight,
    );
  });

  it('CommandPaletteInput: a bare query field (no border or fill), as core', () => {
    const tree = renderWithTheme(<CommandPaletteInput />);
    const framed = tree.root.findAll(
      node =>
        isHost(node) &&
        typeof flattenedStyle(node).borderWidth === 'number' &&
        (flattenedStyle(node).borderWidth as number) > 0,
    );
    expect(framed).toHaveLength(0);
  });

  it('MultiSelector: the "+N" words are label size at the medium weight', () => {
    const {value: s, a} = read(useMultiSelectorStyles);
    expect(s.more.fontSize).toBe(textStyle(a, 'label').fontSize);
    expect(s.more.fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium)
        .fontWeight,
    );
  });

  it('Tokenizer: popover menu surface with no border, s3 empty padding, s1 around the "+N" words', () => {
    const {value: s, a} = read(useTokenizerStyles);
    expect(s.menu.backgroundColor).toBe(a.tokens.color.backgroundPopover);
    expect('borderWidth' in s.menu).toBe(false);
    expect(s.empty.padding).toBe(a.tokens.space.s3);
    expect(s.more.paddingHorizontal).toBe(a.tokens.space.s1);
  });

  it('PowerSearchFilterEditor: core edit popover content padding', () => {
    const {value: s, a} = read(usePowerSearchFilterEditorStyles);
    expect(s.root.padding).toBe(a.tokens.space.s4);
  });

  it('CommandPalette: query row, list, group, empty message', () => {
    const sp = read(useAstryx).a.tokens.space;
    expect(read(useCommandPaletteStyles).value.inputRow).toMatchObject({
      paddingVertical: sp.s3,
      paddingHorizontal: sp.s2,
    });
    expect(read(useCommandPaletteListStyles).value.content.padding).toBe(sp.s1);
    const group = read(useCommandPaletteGroupStyles);
    expect(group.value.root).toMatchObject({
      paddingVertical: sp.s1,
      gap: sp.s0_5,
    });
    expect(group.value.heading.fontWeight).toBe(
      textStyle(group.a, 'supporting').fontWeight,
    );
    expect(read(useCommandPaletteEmptyStyles).value.root.paddingVertical).toBe(
      sp.s8,
    );
  });

  it('FileInput: the dropzone pads s4 inline', () => {
    const {value: s, a} = read(useFileInputStyles);
    expect(s.dropzone.paddingHorizontal).toBe(a.tokens.space.s4);
  });
});
