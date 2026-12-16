// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * iOS Default: a hand-written theme of this library (a React Native divergence from core, upstream-gaps G48) that aims to
 * look the way iOS does — Apple's semantic colours, text styles, corner shapes and SF Symbols, and the native control
 * wherever the library has one (`native.presentation: 'all'`). Design: docs/architecture/proposals/ios-default-theme.md.
 *
 * Every iOS value lives in the tables of this file. Colours are Apple's published sRGB values of the iOS semantic colours
 * (iOS 26–27) as static `#rrggbbaa` strings, not `PlatformColor` (tokens feed colour arithmetic and contrast tests): light
 * and dark follow the Astryx mode, Increase Contrast comes from `increasedContrast`. What a value cannot express — Neutral's
 * data and syntax palettes, its shadows — comes from Neutral by deepMerge. Offered on iOS only (`native.platforms`).
 * Not a claim of native support or HIG conformance.
 */
import type {ThemeComponentOverrides} from '../../theme/componentOverrideTypes';
import {neutralTheme} from '../../theme/generated/neutralTheme';
import type {
  ColorTokens,
  ColorValue,
  DeepPartial,
  ThemeDefinition,
  Tokens,
} from '../../theme/generated/Tokens';
import {deepMerge} from '../../theme/internal/state';

type Mode = 'light' | 'dark';
type PerMode = Readonly<Record<Mode, ColorValue>>;

/**
 * Apple's iOS system colours (sRGB), light / dark / Increase Contrast light / Increase Contrast dark: the iOS 26–27 palette
 * as UIKit resolves it (UIColor.system* resolved for each trait combination on the iOS 27 simulator runtime; iOS 26
 * changed most hues from the iOS 13–18 set, e.g. systemBlue #007AFF → #0088FF).
 */
const SYSTEM = {
  blue: {
    light: '#0088ffff',
    dark: '#0091ffff',
    contrastLight: '#1e6ef4ff',
    contrastDark: '#5cb8ffff',
  },
  red: {
    light: '#ff383cff',
    dark: '#ff4245ff',
    contrastLight: '#e9152dff',
    contrastDark: '#ff6165ff',
  },
  green: {
    light: '#34c759ff',
    dark: '#30d158ff',
    contrastLight: '#008932ff',
    contrastDark: '#4ad968ff',
  },
  orange: {
    light: '#ff8d28ff',
    dark: '#ff9230ff',
    contrastLight: '#c55300ff',
    contrastDark: '#ffa056ff',
  },
  yellow: {
    light: '#ffcc00ff',
    dark: '#ffd600ff',
    contrastLight: '#a16a00ff',
    contrastDark: '#fedf43ff',
  },
  teal: {
    light: '#00c3d0ff',
    dark: '#00d2e0ff',
    contrastLight: '#008198ff',
    contrastDark: '#3bddecff',
  },
  cyan: {
    light: '#00c0e8ff',
    dark: '#3cd3feff',
    contrastLight: '#007eaeff',
    contrastDark: '#6dd9ffff',
  },
  purple: {
    light: '#cb30e0ff',
    dark: '#db34f2ff',
    contrastLight: '#b02fc2ff',
    contrastDark: '#ea8dffff',
  },
  pink: {
    light: '#ff2d55ff',
    dark: '#ff375fff',
    contrastLight: '#e7124dff',
    contrastDark: '#ff8ac4ff',
  },
  gray: {
    light: '#8e8e93ff',
    dark: '#8e8e93ff',
    contrastLight: '#6c6c70ff',
    contrastDark: '#aeaeb2ff',
  },
} as const satisfies Record<
  string,
  Readonly<Record<Mode | 'contrastLight' | 'contrastDark', ColorValue>>
>;

/**
 * Apple's label, background, fill and separator colours, measured the same way (scripts/ios-system-colors): light / dark,
 * then Increase Contrast light / dark where UIKit changes them (an entry without `contrast*` keeps its value).
 */
const SEMANTIC = {
  label: {light: '#000000ff', dark: '#ffffffff'},
  secondaryLabel: {
    light: '#3c3c4399',
    dark: '#ebebf599',
    contrastLight: '#3c3c43cc',
    contrastDark: '#ebebf5b2',
  },
  tertiaryLabel: {
    light: '#3c3c434c',
    dark: '#ebebf54c',
    contrastLight: '#3c3c43b2',
    contrastDark: '#ebebf58c',
  },
  systemGroupedBackground: {
    light: '#f2f2f7ff',
    dark: '#000000ff',
    contrastLight: '#ebebf0ff',
    contrastDark: '#000000ff',
  },
  secondarySystemGroupedBackground: {
    light: '#ffffffff',
    dark: '#1c1c1eff',
    contrastLight: '#ffffffff',
    contrastDark: '#242426ff',
  },
  /** Menus, alerts and popovers sit one step up: tertiarySystemGroupedBackground in dark (UIKit's elevated surface). */
  elevatedBackground: {
    light: '#ffffffff',
    dark: '#2c2c2eff',
    contrastLight: '#ffffffff',
    contrastDark: '#363638ff',
  },
  systemGray6: {
    light: '#f2f2f7ff',
    dark: '#1c1c1eff',
    contrastLight: '#ebebf0ff',
    contrastDark: '#242426ff',
  },
  systemFill: {
    light: '#78788033',
    dark: '#7878805c',
    contrastLight: '#78788047',
    contrastDark: '#78788070',
  },
  tertiarySystemFill: {
    light: '#7676801f',
    dark: '#7676803d',
    contrastLight: '#76768033',
    contrastDark: '#76768052',
  },
  quaternarySystemFill: {
    light: '#74748014',
    dark: '#7676802e',
    contrastLight: '#74748029',
    contrastDark: '#76768042',
  },
  // UIKit keeps both separators under Increase Contrast.
  separator: {light: '#3c3c431f', dark: '#54545880'},
  opaqueSeparator: {light: '#e7e7e8ff', dark: '#2a2a2cff'},
  /**
   * The strong border (`borderEmphasized`: unchecked Checkbox and Radio outlines, strong Divider, Kbd, TreeList guides,
   * Calendar's today ring, Skeleton, and every border under Increase Contrast): systemGray, the lightest Apple gray whose
   * outline reaches 3:1 on the white surface (systemGray3 #c7c7cc is about 1.7:1, opaqueSeparator about 1.2:1).
   */
  strongBorder: {
    light: '#8e8e93ff',
    dark: '#8e8e93ff',
    contrastLight: '#6c6c70ff',
    contrastDark: '#aeaeb2ff',
  },
  white: {light: '#ffffffff', dark: '#ffffffff'},
  black: {light: '#000000ff', dark: '#000000ff'},
  /** The dimming behind a modal: black at 40% / 60%. */
  scrim: {light: '#00000066', dark: '#00000099'},
  shadow: {light: '#00000026', dark: '#00000066'},
  /** A dark toast or HUD surface on light; a light one on dark. */
  inverted: {light: '#1c1c1eff', dark: '#f2f2f7ff'},
} as const satisfies Record<
  string,
  PerMode &
    Partial<Readonly<Record<'contrastLight' | 'contrastDark', ColorValue>>>
>;

/**
 * The search field on a glass sheet (SearchField `auto` on an elevated surface; `native.searchFieldOnElevated`), measured
 * from Apple Maps' sheet search field (MapsSearchTextField, 318x44 pt, iOS 26.2 simulator, default text size; centre-line
 * samples of the @3x stills): the capsule is LIGHTER than the sheet — light #FBFBFF on the sheet's #EEEEF3, dark #252527
 * on #1C1C1E — with a 1 pt light rim all round (light white; dark a 70→60→52 gradient over 3 px, its mean #3D3D41). No
 * UIKit semantic colour resolves to these (the closest, secondarySystemGroupedBackground, is #FFFFFF / #2C2C2E elevated),
 * so they are pinned here. No shadow.
 */
const ELEVATED_SEARCH_FIELD = {
  fill: {light: '#fbfbffff', dark: '#252527ff'},
  rim: {light: '#ffffffff', dark: '#3d3d41ff'},
} as const;

/** A tinted fill of a colour: 15% in light, 24% in dark (iOS tinted buttons and badges). */
const TINT_ALPHA: Readonly<Record<Mode, string>> = {light: '26', dark: '3d'};
/** A tinted border: 40%. */
const BORDER_ALPHA = '66';
const alpha = (color: ColorValue, byte: string): ColorValue =>
  `${color.slice(0, 7)}${byte}` as ColorValue;

type Family =
  | 'Blue'
  | 'Cyan'
  | 'Gray'
  | 'Green'
  | 'Orange'
  | 'Pink'
  | 'Purple'
  | 'Red'
  | 'Teal'
  | 'Yellow';
const FAMILIES: Readonly<Record<Family, keyof typeof SYSTEM>> = {
  Blue: 'blue',
  Cyan: 'cyan',
  Gray: 'gray',
  Green: 'green',
  Orange: 'orange',
  Pink: 'pink',
  Purple: 'purple',
  Red: 'red',
  Teal: 'teal',
  Yellow: 'yellow',
};

/**
 * Readable words in a colour: Apple's Increase Contrast variant in light (the standard green, orange and yellow are near
 * 2:1 on white), the standard colour in dark.
 */
const words = (name: keyof typeof SYSTEM, mode: Mode): ColorValue =>
  mode === 'light' ? SYSTEM[name].contrastLight : SYSTEM[name].dark;

function colors(mode: Mode): Partial<ColorTokens> {
  const s = (name: keyof typeof SEMANTIC) => SEMANTIC[name][mode];
  const sys = (name: keyof typeof SYSTEM) => SYSTEM[name][mode];
  const families: Partial<Record<keyof ColorTokens, ColorValue>> = {};
  for (const [family, name] of Object.entries(FAMILIES) as Array<
    [Family, keyof typeof SYSTEM]
  >) {
    families[`background${family}`] = alpha(sys(name), TINT_ALPHA[mode]);
    families[`border${family}`] = alpha(sys(name), BORDER_ALPHA);
    families[`icon${family}`] = sys(name);
    families[`text${family}`] = words(name, mode);
  }
  return {
    ...families,
    accent: sys('blue'),
    accentMuted: alpha(sys('blue'), TINT_ALPHA[mode]),
    tintHover: alpha(sys('blue'), '14'),
    onAccent: s('white'),
    neutral: s('tertiarySystemFill'),
    backgroundBody: s('systemGroupedBackground'),
    backgroundCard: s('secondarySystemGroupedBackground'),
    backgroundSurface: s('secondarySystemGroupedBackground'),
    backgroundPopover: s('elevatedBackground'),
    backgroundMuted: s('systemGray6'),
    backgroundInverted: s('inverted'),
    backgroundErrorInverted: sys('red'),
    textPrimary: s('label'),
    // Apple's standard secondaryLabel, as iOS draws it (3.3:1 on the grouped page in light): this theme mirrors the
    // system, contrast included; Increase Contrast swaps in Apple's own higher-contrast label (increasedContrast below).
    textSecondary: s('secondaryLabel'),
    textDisabled: s('tertiaryLabel'),
    textAccent: sys('blue'),
    textError: words('red', mode),
    textSuccess: words('green', mode),
    textWarning: words('orange', mode),
    textInfo: sys('blue'),
    iconPrimary: s('label'),
    iconSecondary: s('secondaryLabel'),
    iconDisabled: s('tertiaryLabel'),
    iconAccent: sys('blue'),
    iconError: sys('red'),
    iconSuccess: sys('green'),
    iconWarning: sys('orange'),
    iconInfo: sys('blue'),
    border: s('separator'),
    borderEmphasized: s('strongBorder'),
    borderError: sys('red'),
    borderSuccess: sys('green'),
    borderWarning: sys('orange'),
    borderInfo: sys('blue'),
    error: sys('red'),
    errorMuted: alpha(sys('red'), TINT_ALPHA[mode]),
    onError: s('white'),
    onErrorMuted: words('red', mode),
    success: sys('green'),
    successMuted: alpha(sys('green'), TINT_ALPHA[mode]),
    onSuccess: s('white'),
    onSuccessMuted: words('green', mode),
    warning: sys('orange'),
    warningMuted: alpha(sys('orange'), TINT_ALPHA[mode]),
    // Black on systemOrange: white words on it are near 2:1.
    onWarning: s('black'),
    onWarningMuted: words('orange', mode),
    info: sys('blue'),
    infoMuted: alpha(sys('blue'), TINT_ALPHA[mode]),
    onInfo: s('white'),
    onInfoMuted: words('blue', mode),
    onDark: s('white'),
    onLight: s('black'),
    overlay: s('scrim'),
    overlayHover: s('quaternarySystemFill'),
    overlayPressed: s('tertiarySystemFill'),
    shadow: s('shadow'),
    skeleton: s('systemFill'),
    track: s('systemFill'),
  };
}

/** The colours UIKit resolves under Increase Contrast (measured, scripts/ios-system-colors; the separators stay). */
function contrastColors(mode: Mode): Partial<ColorTokens> {
  const hc = (name: keyof typeof SYSTEM) =>
    mode === 'light' ? SYSTEM[name].contrastLight : SYSTEM[name].contrastDark;
  const sc = (name: keyof typeof SEMANTIC): ColorValue => {
    const entry: PerMode &
      Partial<Record<'contrastLight' | 'contrastDark', ColorValue>> =
      SEMANTIC[name];
    return (
      (mode === 'light' ? entry.contrastLight : entry.contrastDark) ??
      entry[mode]
    );
  };
  const families: Partial<Record<keyof ColorTokens, ColorValue>> = {};
  for (const [family, name] of Object.entries(FAMILIES) as Array<
    [Family, keyof typeof SYSTEM]
  >) {
    families[`icon${family}`] = hc(name);
    families[`text${family}`] = hc(name);
  }
  return {
    ...families,
    accent: hc('blue'),
    textAccent: hc('blue'),
    iconAccent: hc('blue'),
    textInfo: hc('blue'),
    iconInfo: hc('blue'),
    error: hc('red'),
    textError: hc('red'),
    iconError: hc('red'),
    borderError: hc('red'),
    success: hc('green'),
    textSuccess: hc('green'),
    iconSuccess: hc('green'),
    warning: hc('orange'),
    textWarning: hc('orange'),
    iconWarning: hc('orange'),
    // Labels, backgrounds and fills as UIKit resolves them under Increase Contrast; the separators stay.
    textSecondary: sc('secondaryLabel'),
    iconSecondary: sc('secondaryLabel'),
    borderEmphasized: sc('strongBorder'),
    textDisabled: sc('tertiaryLabel'),
    iconDisabled: sc('tertiaryLabel'),
    backgroundBody: sc('systemGroupedBackground'),
    backgroundCard: sc('secondarySystemGroupedBackground'),
    backgroundSurface: sc('secondarySystemGroupedBackground'),
    backgroundPopover: sc('elevatedBackground'),
    backgroundMuted: sc('systemGray6'),
    neutral: sc('tertiarySystemFill'),
    overlayHover: sc('quaternarySystemFill'),
    overlayPressed: sc('tertiarySystemFill'),
    skeleton: sc('systemFill'),
    track: sc('systemFill'),
  };
}

const SYSTEM_STACK = ['-apple-system', 'system-ui', 'sans-serif'];
const CODE_STACK = ['ui-monospace', 'Menlo', 'monospace'];

/** Apple text style at the default Dynamic Type size: size and leading in pt → the library's size and line multiplier. */
const style = (
  size: number,
  leading: number,
  weight: 400 | 500 | 600 | 700,
) => ({size, leading: Math.round((leading / size) * 10000) / 10000, weight});

/** Apple's text styles on the library's type ramp (design doc, "Type"). */
const TYPE: DeepPartial<Tokens['font']> = {
  family: {body: SYSTEM_STACK, heading: SYSTEM_STACK, code: CODE_STACK},
  // display-2 is the navigation tier's large-title role (React Native navigation DEFAULT_LARGE_TITLE_TYPE), so it is
  // Apple's Large Title as navigation bars draw it (34 pt bold); display-1 matches it (Apple has no larger phone style).
  display1: style(34, 41, 700), // Large Title, emphasised
  display2: style(34, 41, 700), // Large Title, emphasised (navigation large titles)
  display3: style(28, 34, 400), // Title 1
  heading1: style(28, 34, 700), // Title 1, emphasised
  heading2: style(22, 28, 700), // Title 2, emphasised
  heading3: style(20, 25, 600), // Title 3, emphasised
  heading4: style(17, 22, 600), // Headline
  heading5: style(15, 20, 600), // Subheadline, emphasised
  heading6: style(13, 18, 600), // Footnote, emphasised
  large: style(17, 22, 600), // Headline
  body: style(17, 22, 400), // Body
  label: style(15, 20, 500), // Subheadline
  supporting: style(13, 18, 400), // Footnote
  code: style(16, 21, 400), // Callout (Menlo)
  size: {
    s4xs: 8,
    s3xs: 10,
    s2xs: 11,
    xs: 13,
    sm: 15,
    base: 17,
    lg: 20,
    xl: 22,
    s2xl: 28,
    s3xl: 34,
    s4xl: 40,
    s5xl: 48,
  },
  weight: {normal: 400, medium: 500, semibold: 600, bold: 700},
};

/** iOS 26–27 shapes, measured against the simulator's Settings (design doc, "Shape and spacing"). */
const SHAPE: DeepPartial<Tokens> = {
  radius: {
    none: 0,
    inner: 8,
    element: 10,
    container: 26,
    page: 34,
    chat: 18,
    full: 9999,
  },
  // Hairline borders: one pixel on a 3x screen, as UIKit draws separators and field outlines.
  size: {borderWidth: 0.33, elementSm: 28, elementMd: 36, elementLg: 44},
  motion: {
    easeStandard: [0.25, 0.1, 0.25, 1],
    fast: 150,
    fastMin: 110,
    fastMax: 200,
    medium: 350,
    mediumMin: 260,
    mediumMax: 460,
    slow: 500,
    slowMin: 380,
    slowMax: 660,
  },
};

function tokens(mode: Mode): Tokens {
  return deepMerge(neutralTheme[mode], {
    ...SHAPE,
    font: TYPE,
    color: colors(mode),
    focus: {outlineColor: SYSTEM.blue[mode], outlineOffset: 2, outlineWidth: 3},
  } as DeepPartial<Tokens>);
}

/** Continuous (squircle) corners on the components the override seam reaches. */
const CONTINUOUS = {when: {}, root: {borderCurve: 'continuous'}} as const;

/**
 * Drawn field boxes as iOS draws a text field in a form or a search field: a tertiarySystemFill box with no outline
 * (the border stays, transparent, so nothing shifts). A status keeps its coloured border, and focus keeps the accent
 * border and ring (drawn above these rules), so neither state is lost. Native TextInput (UITextField) needs none of it.
 */
const FILLED_FIELD = [
  {
    when: {},
    root: {backgroundColor: '$color.neutral', borderColor: 'transparent'},
  },
  {when: {status: 'error'}, root: {borderColor: '$color.borderError'}},
  {when: {status: 'warning'}, root: {borderColor: '$color.borderWarning'}},
  {when: {status: 'success'}, root: {borderColor: '$color.borderSuccess'}},
  {when: {inputGroup: 'true'}, root: {backgroundColor: 'transparent'}},
] as const;
const FIELD_TARGETS = [
  'ComplexSelector',
  'DateInput',
  'InputGroup',
  'MultiSelector',
  'NumberInput',
  'Selector',
  'TextArea',
  'TextInput',
  'TimeInput',
  'Tokenizer',
  'Typeahead',
] as const;

/** An InputGroup addon inside the filled frame: no fill of its own, and a separator (not the strong border) as its divider. */
const GROUPED_ADDON = [
  {
    when: {inputGroup: 'true'},
    root: {
      backgroundColor: 'transparent',
      borderStartColor: '$color.border',
      borderEndColor: '$color.border',
    },
  },
] as const;

const COMPONENTS_BASE: ThemeComponentOverrides = Object.fromEntries(
  (
    [
      'Badge',
      'Banner',
      'Button',
      'Card',
      'SegmentedControl',
      'SegmentedControlItem',
      ...FIELD_TARGETS,
    ] as const
  ).map(name => [
    name,
    (FIELD_TARGETS as readonly string[]).includes(name)
      ? [CONTINUOUS, ...FILLED_FIELD]
      : [CONTINUOUS],
  ]),
) as ThemeComponentOverrides;
const COMPONENTS: ThemeComponentOverrides = {
  ...COMPONENTS_BASE,
  InputGroupText: GROUPED_ADDON,
};

export const iosDefaultTheme: ThemeDefinition = {
  name: 'iosDefault',
  light: tokens('light'),
  dark: tokens('dark'),
  // Apple's sizes are already phone sizes: no coarse-pointer growth.
  adaptations: [],
  onDark: {
    color: {
      accent: SEMANTIC.white.dark,
      iconPrimary: SEMANTIC.white.dark,
      textPrimary: SEMANTIC.white.dark,
    },
  },
  onLight: {
    color: {
      accent: SEMANTIC.black.light,
      iconPrimary: SEMANTIC.black.light,
      textPrimary: SEMANTIC.black.light,
    },
  },
  local: {light: {}, dark: {}},
  components: COMPONENTS,
  increasedContrast: {
    light: {
      color: contrastColors('light'),
      focus: {outlineColor: SYSTEM.blue.contrastLight},
    },
    dark: {
      color: contrastColors('dark'),
      focus: {outlineColor: SYSTEM.blue.contrastDark},
    },
  },
  // The system's own shapes where UIKit draws the control: the native button keeps its dynamic corners (the theme's
  // element radius is the drawn controls' and the filled field's).
  native: {
    presentation: 'all',
    iconSource: 'platform',
    platforms: ['ios'],
    textField: 'filled',
    textFieldFill: 'system',
    buttonShape: 'system',
    searchFieldOnElevated: ELEVATED_SEARCH_FIELD,
  },
};
