// Copyright (c) Meta Platforms, Inc. and affiliates.

// The selection fill (internal/selection) reads on the page and on a surface in every theme and mode, and every component
// that fills a selection (Item and the rows built on it — ListItem, the command palette —, Table rows, checkbox list
// rows, Chip, DateRangeInput's presets) takes it.
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {useCheckboxListItemStyles} from '../CheckboxList/CheckboxListItem.styles';
import {useChipStyles} from '../Chip/Chip.styles';
import {useDateRangeInputStyles} from '../DateRangeInput/DateRangeInput.styles';
import {useItemStyles} from '../Item/Item.styles';
import {useTableStyles} from '../Table/Table.styles';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {paintsAsBackdrop} from './paint';
import {selectionFill} from './selection';
import {useAstryx} from '../theme/useAstryx';

describe('selection fill', () => {
  it('every theme × mode: the muted accent unless it paints the page or the surface (then the pressed overlay); the fill never paints either; all five components take it', () => {
    let swapped = 0;
    for (const {name, theme} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const c = theme[mode].color;
        const seen: Record<string, unknown> = {};
        let fill: unknown;
        function Probe(): null {
          fill = selectionFill(useAstryx());
          seen.item = useItemStyles().selected.backgroundColor;
          seen.table = useTableStyles().selected.backgroundColor;
          seen.checkboxList =
            useCheckboxListItemStyles().selected.backgroundColor;
          seen.chip = useChipStyles().selected.backgroundColor;
          seen.dateRangePreset =
            useDateRangeInputStyles().presetSelected.backgroundColor;
          return null;
        }
        renderWithTheme(<Probe />, {theme: name, mode});
        const vanishes =
          paintsAsBackdrop(c.accentMuted, c.backgroundBody) ||
          paintsAsBackdrop(c.accentMuted, c.backgroundSurface);
        if (vanishes) swapped += 1;
        expect([name, mode, fill]).toEqual([
          name,
          mode,
          vanishes ? c.overlayPressed : c.accentMuted,
        ]);
        expect([
          name,
          mode,
          paintsAsBackdrop(fill, c.backgroundBody),
          paintsAsBackdrop(fill, c.backgroundSurface),
        ]).toEqual([name, mode, false, false]);
        for (const [component, value] of Object.entries(seen))
          expect([name, mode, component, value]).toEqual([
            name,
            mode,
            component,
            fill,
          ]);
      }
    }
    // Neutral light (accentMuted = the page) and Neutral dark (accentMuted = the surface) at least.
    expect(swapped).toBeGreaterThanOrEqual(2);
  });
});
