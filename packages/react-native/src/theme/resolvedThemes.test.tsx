// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Resolved themes per mode (theme/internal/state.ts `resolvedThemes`, AstryxProvider `useProviderValue`): a provider keeps
 * the Astryx value it resolved for each mode, so a Light/Dark flip swaps references. These tests check identity and
 * token equality in JavaScript, not what a device draws.
 */
import React from 'react';
import {Dimensions} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {AstryxProvider} from './AstryxProvider';
import {ComponentTokenScope} from './componentOverrides';
import {MediaTheme} from './MediaTheme';
import {Theme} from './Theme';
import {ASTRYX_THEMES} from './generated/themes';
import {
  createAstryx,
  NO_SETTINGS,
  tokensFor,
  type AstryxInputs,
} from './internal/state';
import {useAstryx, type Astryx} from './useAstryx';
import {createStyles} from '../styles/createStyles';
import type {ModePreference} from './internal/state';

const useColorSchemeMock = jest.requireMock(
  'react-native/Libraries/Utilities/useColorScheme',
).default as jest.Mock;
afterEach(() =>
  useColorSchemeMock.mockReset().mockImplementation(() => 'light'),
);

const THEME_A = (ASTRYX_THEMES[0] as (typeof ASTRYX_THEMES)[number]).theme;
const THEME_B = (
  ASTRYX_THEMES[1] ?? (ASTRYX_THEMES[0] as (typeof ASTRYX_THEMES)[number])
).theme;

const useProbeStyles = createStyles(a => ({
  root: {
    backgroundColor: a.tokens.color.backgroundSurface,
    color: a.tokens.color.textPrimary,
  },
}));

type Seen = {astryx: Astryx; styles: ReturnType<typeof useProbeStyles>};

function Probe({
  id,
  seen,
  mounts,
}: {
  id: string;
  seen: Record<string, Seen>;
  mounts: Record<string, number>;
}) {
  const astryx = useAstryx();
  const styles = useProbeStyles();
  seen[id] = {astryx, styles};
  React.useEffect(() => {
    mounts[id] = (mounts[id] ?? 0) + 1;
  }, [id, mounts]);
  return null;
}

/** An app shape: a root provider, a nested Theme (pinned to the root's mode), a MediaTheme and a component token scope. */
function Tree({
  mode,
  seen,
  mounts,
}: {
  mode: ModePreference;
  seen: Record<string, Seen>;
  mounts: Record<string, number>;
}) {
  return (
    <AstryxProvider theme={THEME_A} mode={mode} textScaleOverride={1}>
      <Probe id="root" seen={seen} mounts={mounts} />
      <Theme theme={THEME_B} mode={mode === 'system' ? 'system' : mode}>
        <Probe id="theme" seen={seen} mounts={mounts} />
        <MediaTheme mode="dark">
          <Probe id="media" seen={seen} mounts={mounts} />
        </MediaTheme>
      </Theme>
      <ComponentTokenScope tokens={{color: {accent: '#123456'}}}>
        <Probe id="scope" seen={seen} mounts={mounts} />
      </ComponentTokenScope>
    </AstryxProvider>
  );
}

function mountTree() {
  const seen: Record<string, Seen> = {};
  const mounts: Record<string, number> = {};
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<Tree mode="light" seen={seen} mounts={mounts} />);
  });
  const flip = (mode: ModePreference): Record<string, Seen> => {
    act(() => tree?.update(<Tree mode={mode} seen={seen} mounts={mounts} />));
    return {...seen};
  };
  return {seen: (): Record<string, Seen> => ({...seen}), mounts, flip};
}

const IDS = ['root', 'theme', 'media', 'scope'] as const;

describe('resolved themes per mode', () => {
  it('keeps useAstryx() and its style trees identical per (theme, mode) across flips, in every nested provider', () => {
    const t = mountTree();
    const light = t.seen();
    const dark = t.flip('dark');
    for (const id of IDS) {
      if (id !== 'media') {
        expect(dark[id]?.astryx).not.toBe(light[id]?.astryx);
      }
    }
    expect(dark.root?.astryx.mode).toBe('dark');
    const lightAgain = t.flip('light');
    const darkAgain = t.flip('dark');
    for (const id of IDS) {
      expect(lightAgain[id]?.astryx).toBe(light[id]?.astryx);
      expect(lightAgain[id]?.styles).toBe(light[id]?.styles);
      expect(darkAgain[id]?.astryx).toBe(dark[id]?.astryx);
      expect(darkAgain[id]?.styles).toBe(dark[id]?.styles);
    }
  });

  it('gives the same Astryx value to a requested mode and to System showing that mode', () => {
    const t = mountTree();
    const light = t.seen();
    const system = t.flip('system');
    expect(system.root?.astryx).toBe(light.root?.astryx);
    expect(system.scope?.astryx).toBe(light.scope?.astryx);
    useColorSchemeMock.mockImplementation(() => 'dark');
    const systemDark = t.flip('system');
    expect(systemDark.root?.astryx.mode).toBe('dark');
    const dark = t.flip('dark');
    expect(dark.root?.astryx).toBe(systemDark.root?.astryx);
  });

  it('a requested mode ignores the system scheme changing under it (the window-override echo re-renders no consumer)', () => {
    let renders = 0;
    const Counted = React.memo(function Counted() {
      useAstryx();
      renders += 1;
      return null;
    });
    const app = (
      <AstryxProvider theme={THEME_A} mode="dark" textScaleOverride={1}>
        <Counted />
      </AstryxProvider>
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(app);
    });
    expect(renders).toBe(1);
    // AstryxAppearance.setOverride('dark') turns the window dark: React Native now reports a dark scheme.
    useColorSchemeMock.mockImplementation(() => 'dark');
    act(() =>
      tree?.update(
        <AstryxProvider theme={THEME_A} mode="dark" textScaleOverride={1}>
          <Counted />
        </AstryxProvider>,
      ),
    );
    expect(renders).toBe(1);
    // Following the system, the scheme matters: a change reaches consumers.
    act(() =>
      tree?.update(
        <AstryxProvider theme={THEME_A} mode="system" textScaleOverride={1}>
          <Counted />
        </AstryxProvider>,
      ),
    );
    expect(renders).toBe(2);
    useColorSchemeMock.mockImplementation(() => 'light');
    act(() =>
      tree?.update(
        <AstryxProvider theme={THEME_A} mode="system" textScaleOverride={1}>
          <Counted />
        </AstryxProvider>,
      ),
    );
    expect(renders).toBe(3);
  });

  it('never remounts the tree on a flip', () => {
    const t = mountTree();
    t.flip('dark');
    t.flip('light');
    t.flip('system');
    for (const id of IDS) {
      expect(t.mounts[id]).toBe(1);
    }
  });

  it('a new theme input still resolves afresh', () => {
    const seen: Record<string, Seen> = {};
    let tree: renderer.ReactTestRenderer | undefined;
    const first = THEME_A;
    const second = THEME_B;
    const mounts: Record<string, number> = {};
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={first} mode="light" textScaleOverride={1}>
          <Probe id="p" seen={seen} mounts={mounts} />
        </AstryxProvider>,
      );
    });
    const a = seen.p?.astryx;
    act(() =>
      tree?.update(
        <AstryxProvider theme={second} mode="light" textScaleOverride={1}>
          <Probe id="p" seen={seen} mounts={mounts} />
        </AstryxProvider>,
      ),
    );
    expect(seen.p?.astryx).not.toBe(a);
    expect(seen.p?.astryx.themeName).toBe(second.name);
  });
});

/** Every field a component reads from an Astryx value, resolvers and functions by their answers. */
function snapshot(a: Astryx) {
  const {tokens, icons, fonts, scaled, border, ...scalars} = a;
  return {
    tokens,
    scalars,
    border: border(),
    scaled: [0, 1, 12.5, 44].map(scaled),
    icons: ['chevron-right', 'close', 'search', 'check'].map(name =>
      icons.resolve(name as never),
    ),
    iconSources: icons.sources().length,
    fonts: [
      fonts.resolve(tokens.font.family.body, tokens.font.weight.normal),
      fonts.resolve(tokens.font.family.heading, tokens.font.weight.bold),
    ],
  };
}

describe('token equality, both modes, every theme', () => {
  // Main's provider value was `createAstryx(inputs)` for every inputs change: the resolved value must equal it field by field.
  for (const entry of ASTRYX_THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${entry.name} ${mode}: the provider's value equals createAstryx and the theme's tokens`, () => {
        const seen: Record<string, Seen> = {};
        const mounts: Record<string, number> = {};
        act(() => {
          renderer.create(
            <AstryxProvider
              theme={entry.theme}
              mode={mode}
              textScaleOverride={1}>
              <Probe id="p" seen={seen} mounts={mounts} />
            </AstryxProvider>,
          );
        });
        const resolved = seen.p?.astryx as Astryx;
        const width = Dimensions.get('window').width;
        const inputs: AstryxInputs = {
          theme: entry.theme,
          modePreference: mode,
          systemMode: 'light',
          media: null,
          width,
          textScale: 1,
          textScaleOverride: 1,
          fonts: undefined,
          icons: undefined,
          nativeTheme: undefined,
          components: undefined,
          tokenOverridePaths: [],
          settings: NO_SETTINGS,
          isRTL: false,
        };
        expect(snapshot(resolved)).toEqual(snapshot(createAstryx(inputs)));
        expect(resolved.tokens).toBe(tokensFor(entry.theme, mode, null, width));
      });
    }
  }
});
