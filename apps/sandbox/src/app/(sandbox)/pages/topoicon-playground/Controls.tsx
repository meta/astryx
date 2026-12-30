// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Controls.tsx
 * @input The view, the library on screen and callbacks that change them
 * @output Exports `Controls`, the `View` that they edit, its default and the presets
 * @position TopoIcon playground; the column of sliders and switches
 */

import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Slider} from '@astryxdesign/core/Slider';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import type {ReactNode} from 'react';
import type {IconStyle, Settings} from './engine';
import {LIBRARY_IDS, LIBRARY_LABEL, type ShownLibraryId} from './libraryInfo';

/** The corners slider stops at the drawing when it passes this close. */
const SNAP = 4;

// ----------------------------------------------------------------- settings

/** What the controls hold. Percentages are whole numbers, as the sliders show them. */
export interface View {
  style: IconStyle;
  fillFrom: Settings['fillFrom'];
  duotone: Settings['duotone'];
  isPixel: boolean;
  grid: number;
  size: number;
  isThickenedWhenSmall: boolean;
  weight: number;
  sharpness: number;
  squareEnds: number;
  endsFollowCorners: boolean;
  keepsBox: boolean;
  hasCentrelines: boolean;
  hasOriginal: boolean;
}

export const DEFAULT_VIEW: View = {
  style: 'outline',
  fillFrom: 'auto',
  duotone: 'body',
  isPixel: false,
  grid: 16,
  size: 32,
  isThickenedWhenSmall: true,
  weight: 500,
  sharpness: 0,
  squareEnds: 0,
  endsFollowCorners: true,
  keepsBox: true,
  hasCentrelines: false,
  hasOriginal: false,
};

export const PRESETS: Readonly<Record<string, Partial<View>>> = {
  'As drawn': {},
  Soft: {sharpness: -80, weight: 420},
  Crisp: {sharpness: 65, endsFollowCorners: false},
  Sharp: {sharpness: 100, squareEnds: 100},
  'Bold sharp': {sharpness: 100, squareEnds: 100, weight: 780},
  'Soft duotone': {style: 'duotone', sharpness: -50},
  'Solid sharp': {style: 'filled', sharpness: 100, squareEnds: 100},
  Pixel: {isPixel: true, sharpness: 100, squareEnds: 100},
  'Pixel duotone': {isPixel: true, grid: 20, style: 'duotone'},
};

const DUOTONE_HELP: Readonly<Record<Settings['duotone'], string>> = {
  body: 'The largest area of each object. Marks drawn on top stay plain.',
  detail: 'The smallest area of each object, such as a header or a lens.',
  drawn: 'The areas that the library’s own duotone icons shade.',
};

// ---------------------------------------------------------------- controls

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  help,
  layout = 'fill',
}: {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (value: T) => void;
  help?: string;
  /** `hug` is small and gives long labels more room than short ones. */
  layout?: 'fill' | 'hug';
}) {
  return (
    <VStack gap={2}>
      <Text type="label">{label}</Text>
      <SegmentedControl
        label={label}
        layout={layout}
        size={layout === 'hug' ? 'sm' : undefined}
        value={value}
        onChange={next => {
          const option = options.find(([id]) => id === next);
          if (option) {
            onChange(option[0]);
          }
        }}>
        {options.map(([id, text]) => (
          <SegmentedControlItem key={id} value={id} label={text} />
        ))}
      </SegmentedControl>
      {help && (
        <Text type="supporting" color="secondary">
          {help}
        </Text>
      )}
    </VStack>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <Switch
      label={label}
      labelPosition="start"
      labelSpacing="spread"
      width="100%"
      value={value}
      onChange={onChange}
    />
  );
}

export function Controls({
  hasDrawnDuotone,
  libraryId,
  hasUploaded,
  uploadPanel,
  drawnWidth,
  view,
  onChange,
  onLibraryChange,
}: {
  /** Whether the library has duotone icons of its own. */
  hasDrawnDuotone: boolean;
  libraryId: ShownLibraryId;
  /** Whether there are uploaded icons to go back to. */
  hasUploaded: boolean;
  uploadPanel: ReactNode;
  /** The stroke width that the chosen icon is drawn with. */
  drawnWidth: number;
  view: View;
  onChange: (change: Partial<View>) => void;
  onLibraryChange: (id: ShownLibraryId) => void;
}) {
  const strokeWidth = (1 + (view.weight - 500) / 800) * drawnWidth;
  const changeSharpness = (next: number) => {
    const isPassing =
      Math.abs(next) < SNAP && Math.abs(next) < Math.abs(view.sharpness);
    const sharpness = isPassing ? 0 : next;
    onChange({
      sharpness,
      squareEnds: view.endsFollowCorners
        ? Math.max(0, sharpness)
        : view.squareEnds,
    });
  };
  return (
    <VStack gap={5}>
      <Choice
        label="Library"
        value={libraryId}
        layout={hasUploaded ? 'hug' : 'fill'}
        options={[
          ...LIBRARY_IDS.map(id => [id, LIBRARY_LABEL[id]] as const),
          ...(hasUploaded ? [['uploaded', 'Yours'] as const] : []),
        ]}
        onChange={onLibraryChange}
      />
      {uploadPanel}
      <Choice
        label="Style"
        value={view.style}
        options={[
          ['outline', 'Outline'],
          ['filled', 'Filled'],
          ['duotone', 'Duotone'],
        ]}
        onChange={style => onChange({style})}
      />
      {view.style === 'duotone' && (
        <Choice
          label="Second colour goes to"
          value={view.duotone}
          options={[
            ['body', 'Body'],
            ['detail', 'Detail'],
            ...(hasDrawnDuotone ? [['drawn', 'As drawn'] as const] : []),
          ]}
          onChange={duotone => onChange({duotone})}
          help={DUOTONE_HELP[view.duotone]}
        />
      )}
      {view.style === 'filled' && (
        <Choice
          label="Filled comes from"
          value={view.fillFrom}
          options={[
            ['auto', 'Best'],
            ['morph', 'Morph'],
            ['drawn', 'Drawn'],
          ]}
          onChange={fillFrom => onChange({fillFrom})}
        />
      )}
      <Choice
        label="Edges"
        value={view.isPixel ? 'pixel' : 'smooth'}
        options={[
          ['smooth', 'Smooth'],
          ['pixel', 'Pixel'],
        ]}
        onChange={edges => onChange({isPixel: edges === 'pixel'})}
      />
      {view.isPixel && (
        <Slider
          label="Pixel grid"
          value={view.grid}
          min={12}
          max={24}
          valueDisplay="text"
          formatValue={n => `${n} × ${n}`}
          onChange={(grid: number) => onChange({grid})}
        />
      )}
      <Slider
        label="Size"
        value={view.size}
        min={12}
        max={48}
        valueDisplay="text"
        formatValue={n => `${n}px`}
        onChange={(size: number) => onChange({size})}
      />
      <Slider
        label="Weight"
        value={view.weight}
        min={100}
        max={900}
        step={10}
        valueDisplay="text"
        formatValue={n => `${n}`}
        description={`Stroke ${strokeWidth.toFixed(2)} on the 24 unit grid`}
        onChange={(weight: number) => onChange({weight})}
      />
      <Slider
        label="Corners"
        value={view.sharpness}
        min={-100}
        max={100}
        valueDisplay="text"
        formatValue={n =>
          n ? `${Math.abs(n)}% ${n < 0 ? 'rounder' : 'sharper'}` : 'As drawn'
        }
        onChange={changeSharpness}
      />
      <Slider
        label="Line ends"
        value={view.squareEnds}
        min={0}
        max={100}
        valueDisplay="text"
        formatValue={n => (n ? `${n}% square` : 'Round')}
        onChange={(squareEnds: number) =>
          onChange({squareEnds, endsFollowCorners: false})
        }
      />
      <VStack gap={3}>
        <Toggle
          label="Line ends follow corners"
          value={view.endsFollowCorners}
          onChange={endsFollowCorners =>
            onChange({
              endsFollowCorners,
              squareEnds: endsFollowCorners
                ? Math.max(0, view.sharpness)
                : view.squareEnds,
            })
          }
        />
        <Toggle
          label="Thicken strokes below 24px"
          value={view.isThickenedWhenSmall}
          onChange={isThickenedWhenSmall => onChange({isThickenedWhenSmall})}
        />
        <Toggle
          label="Keep sharp icons the original size"
          value={view.keepsBox}
          onChange={keepsBox => onChange({keepsBox})}
        />
        <Toggle
          label="Show centrelines"
          value={view.hasCentrelines}
          onChange={hasCentrelines => onChange({hasCentrelines})}
        />
        <Toggle
          label="Show the original drawing"
          value={view.hasOriginal}
          onChange={hasOriginal => onChange({hasOriginal})}
        />
      </VStack>
    </VStack>
  );
}
