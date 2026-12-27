// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Material picker dialogs' colours (android/src/main/res): every colour role they paint with comes from the Astryx
 * accent, in light and dark mode, so neither the AppCompat app theme's colorAccent (magenta buttons and period chip) nor
 * Material's baseline purple (selection, keyboard toggle) shows.
 */
import {readFileSync} from 'fs';
import {join} from 'path';
import {neutralTheme} from '../../../theme/generated/neutralTheme';

// The platform package's Android resources (this test checks the library theme's colours against them).
const RES = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'platform',
  'android',
  'src',
  'controls',
  'res',
);
const read = (file: string) => readFileSync(join(RES, file), 'utf8');

function colours(file: string): Record<string, string> {
  return Object.fromEntries(
    [...read(file).matchAll(/<color name="([^"]+)">([^<]+)<\/color>/g)].map(
      match => [match[1], match[2]],
    ),
  );
}

function styleItems(name: string): {
  parent: string;
  items: Record<string, string>;
} {
  const xml = read('values/astryx_date_picker.xml');
  const style = new RegExp(
    `<style name="${name.replace(/\./g, '\\.')}" parent="([^"]+)">([\\s\\S]*?)</style>`,
  ).exec(xml);
  if (!style) {
    throw new Error(`no style ${name}`);
  }
  const items = Object.fromEntries(
    [...style[2]!.matchAll(/<item name="([^"]+)">([^<]+)<\/item>/g)].map(
      match => [match[1], match[2]],
    ),
  );
  return {parent: style[1]!, items};
}

/** `#rrggbbaa` (Astryx token) → `#AARRGGBB` (Android colour resource). */
const android = (hex: string) =>
  `#${hex.slice(7, 9)}${hex.slice(1, 7)}`.toUpperCase();

describe('Android picker dialog colours', () => {
  const ROLES = [
    'colorPrimary',
    'colorOnPrimary',
    'colorSecondaryContainer',
    'colorOnSecondaryContainer',
    'colorTertiaryContainer',
    'colorOnTertiaryContainer',
    'colorAccent',
    'colorControlActivated',
    'android:colorAccent',
    'colorOnContainer',
    'colorSurface',
    'colorSurfaceContainerHigh',
    'colorSurfaceContainerHighest',
  ];

  it('the shared colour style maps every role the dialogs paint with to an Astryx colour', () => {
    const {items} = styleItems('AstryxPlatform.PickerColors');
    for (const role of ROLES) {
      expect(items[role]).toMatch(/^@color\/astryx_picker_/);
    }
    expect(items.colorPrimary).toBe('@color/astryx_picker_accent');
    expect(items.colorOnPrimary).toBe('@color/astryx_picker_on_accent');
    expect(items.colorSecondaryContainer).toBe(
      '@color/astryx_picker_accent_muted',
    );
    // The selected hour/minute box is filled with the accent, distinct from the unselected boxes and the dial (muted).
    expect(items.colorPrimaryContainer).toBe('@color/astryx_picker_accent');
    expect(items.colorSurfaceContainerHighest).toBe(
      '@color/astryx_picker_accent_muted',
    );
    // The footer's plain Buttons (no Material overlay under an AppCompat activity) read these two.
    expect(items.colorOnContainer).toBe('@color/astryx_picker_accent');
    expect(items.colorContainer).toBe('@android:color/transparent');
  });

  it('the time picker’s keyboard toggle is a bare icon, not a filled pill', () => {
    expect(styleItems('AstryxPlatform.TimePicker').items.imageButtonStyle).toBe(
      '@style/AstryxPlatform.TimePicker.ModeButton',
    );
    const {parent, items} = styleItems('AstryxPlatform.TimePicker.ModeButton');
    expect(parent).toBe('Widget.Material3.MaterialTimePicker.ImageButton');
    expect(items.materialThemeOverlay).toBe(
      '@style/ThemeOverlay.Material3.Button.TextButton',
    );
    expect(items.backgroundTint).toBe('@android:color/transparent');
  });

  it('both dialog themes inherit those colours', () => {
    expect(styleItems('AstryxPlatform.DatePicker').parent).toBe(
      'AstryxPlatform.PickerColors',
    );
    expect(styleItems('AstryxPlatform.TimePicker').parent).toBe(
      'AstryxPlatform.PickerColors',
    );
  });

  it('the colours are the default (Neutral) theme’s accent, onAccent, accentMuted, textPrimary and backgroundCard in each mode', () => {
    for (const [file, mode] of [
      ['values/astryx_date_picker_colors.xml', neutralTheme.light],
      ['values-night/astryx_date_picker_colors.xml', neutralTheme.dark],
    ] as const) {
      const c = colours(file);
      const tokens = mode!.color as unknown as Record<string, string>;
      expect(c.astryx_picker_accent).toBe(android(tokens.accent!));
      expect(c.astryx_picker_on_accent).toBe(android(tokens.onAccent!));
      expect(c.astryx_picker_accent_muted).toBe(android(tokens.accentMuted!));
      expect(c.astryx_picker_on_accent_muted).toBe(
        android(tokens.textPrimary!),
      );
      expect(c.astryx_picker_surface).toBe(android(tokens.backgroundCard!));
    }
  });
});
