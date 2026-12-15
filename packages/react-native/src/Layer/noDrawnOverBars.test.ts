// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * No drawn layer ever sits above a native bar. A repository tripwire over the library's sources (a
 * static scan, not a proof; placement itself is checked by navigation/barsOverlayRoot.test.tsx): every module that draws
 * over the app goes one of two ways, and a new one fails here until it is classified.
 * - Covering the bars: a UIKit presentation — the platform presentation host (through `usePresentationHost`), or an RN
 *   `Modal` (iOS: a presented `overFullScreen` view controller, above the tab bar controller). The modules allowed to
 *   use RN `Modal` are listed with what they cover.
 * - In the page: the LayerProvider's host, placed inside the layer frame's `clear` area (the safe area less the chrome:
 *   the bars the focused screen reports, and InsetsProvider `chrome`). The modules allowed to present into the host
 *   are listed; each must place against `clear` (or the frame's `chrome`), never against the bare safe area.
 * - Nothing else: no React portal, no second root.
 */
import fs from 'fs';
import path from 'path';
import {importedValueNames, parseSource} from '../../test/sourceAst';

const SRC = path.resolve(__dirname, '..');

/**
 * `AppRegistry.registerComponent` users that register an app's own root (the root the bars belong to), not a second root
 * drawn over one.
 */
const APP_ROOTS: Readonly<Record<string, string>> = fs.existsSync(
  path.join(SRC, 'preview'),
)
  ? {
      'preview/register.tsx':
        "a hosted project's root registration (its App behind the host check), the root the host mounts",
    }
  : {}; // a tree without the project host code (the open package's export) has no second root

/** RN `Modal` users: each covers the screen (bars included) as a UIKit presentation. */
const COVERING_MODALS: Readonly<Record<string, string>> = {
  'AppShell/AppShell.tsx': 'the compact side panel',
  'BottomSheet/BottomSheet.shared.tsx':
    'a drawn modal sheet (Android: one per sheet; iOS goes through the shared Modal)',
  'BottomSheet/internal/modalHost.tsx':
    'the shared iOS Modal of every drawn modal sheet (presentation host absent or `drawn`)',
  'internal/modalWindow.tsx':
    "the modal window of Dialog, AlertDialog, CommandPalette and the modal Drawer (iOS: the presentation host's over-full-screen container where a host builds it; this Modal otherwise)",
  'Lightbox/Lightbox.tsx': 'the full-screen image viewer',
};

/** Modules that present into the LayerProvider host, and why each stays inside the bars. */
const LAYER_PRESENTERS: Readonly<Record<string, 'clear' | 'exempt'>> = {
  'BottomSheet/BottomSheet.shared.tsx': 'clear', // the no-scrim sheet (ClearedSheet; its rest from the chrome at its place)
  'Drawer/Drawer.tsx': 'clear', // the non-modal drawer (ClearedLayer)
  'Popover/internal/anchored.tsx': 'clear', // Popover, HoverCard and the drawn menus (FloatingSurface)
  'Tokenizer/internal/TokenizerMenu.tsx': 'clear',
  'Toast/internal/region.tsx': 'clear', // the toast region (the frame's chrome)
  'Tooltip/Tooltip.tsx': 'clear',
  // Exempt: the drag preview follows the finger and takes no touches (pointerEvents none); the doc-site sample note.
  'Layer/internal/LayerSample.tsx': 'exempt',
};

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // The legacy React Navigation adapter is its own project and draws nothing over the app; testing/ is test-only
      // (the behaviour cases' fixture hosted project presents React Native's Modal on purpose, inside its project).
      if (
        entry.name === 'navigation-legacy' ||
        entry.name === '__tests__' ||
        entry.name === 'testing'
      ) {
        continue;
      }
      sources(full, out);
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.(test|typecheck|examples)\.tsx?$/.test(entry.name) &&
      !entry.name.endsWith('.d.ts')
    ) {
      out.push(full);
    }
  }
  return out;
}

const FILES = sources(SRC).map(file => ({
  rel: path.relative(SRC, file).split(path.sep).join('/'),
  text: fs.readFileSync(file, 'utf8'),
}));

/** Whether a file imports React Native's Modal (a value import, read from the parsed source). */
const importsRNModal = (file: {rel: string; text: string}) =>
  importedValueNames(parseSource(file.rel, file.text), 'react-native').includes(
    'Modal',
  );
const PRESENTS_INTO_LAYER = /\b(?:this\.)?layer\??\.present\(/;

describe('no drawn layer above a native bar (item 4)', () => {
  it('RN Modal is used only by the listed covering surfaces (each a UIKit presentation on iOS)', () => {
    const users = FILES.filter(importsRNModal)
      .map(file => file.rel)
      .sort();
    expect(users).toEqual(Object.keys(COVERING_MODALS).sort());
  });

  it('only the listed modules present into the LayerProvider host', () => {
    const presenters = FILES.filter(file => PRESENTS_INTO_LAYER.test(file.text))
      .map(file => file.rel)
      .sort();
    expect(presenters).toEqual(Object.keys(LAYER_PRESENTERS).sort());
  });

  it('every in-page presenter places inside the clear area (or the chrome), never against the bare safe area', () => {
    // The layer frame's clear area or chrome, or (the no-scrim sheet, which sizes itself for its rest) the chrome at its place.
    const offenders = FILES.filter(
      file =>
        LAYER_PRESENTERS[file.rel] === 'clear' &&
        !/frame\??\.(clear|chrome)\b|useChromeInsets\(\)/.test(file.text),
    ).map(file => file.rel);
    expect(offenders).toEqual([]);
  });

  it('no library placement uses the bare safe area as its bounds', () => {
    const offenders = FILES.filter(file =>
      /bounds(?:=\{\s*|:\s*)frame\.safe\b/.test(file.text),
    ).map(file => file.rel);
    expect(offenders).toEqual([]);
  });

  it('no React portal or second root draws over the app', () => {
    const offenders = FILES.filter(
      file =>
        /\bcreatePortal\b/.test(file.text) ||
        (/AppRegistry\.registerComponent/.test(file.text) &&
          !(file.rel in APP_ROOTS)),
    ).map(file => file.rel);
    expect(offenders).toEqual([]);
    // Each listed app root still registers one (a stale entry fails), and never through a portal.
    for (const rel of Object.keys(APP_ROOTS)) {
      const file = FILES.find(candidate => candidate.rel === rel);
      expect(
        file?.text.match(/AppRegistry\.registerComponent\(/g)?.length,
      ).toBe(1);
    }
  });

  it('the navigation hosts report every screen with its focus, and the native hosts mark their bars native', () => {
    const navigation = FILES.filter(
      file =>
        file.rel.startsWith('navigation/') &&
        file.rel !== 'navigation/core/insets.tsx' &&
        /<ScreenInsetsProvider\b/.test(file.text),
    );
    expect(navigation.map(file => file.rel).sort()).toEqual([
      'navigation/stack/StackHostView.tsx',
      'navigation/stack/modals.tsx',
      'navigation/tabs/TabsHostView.tsx',
      'navigation/tabs/TabsView.tsx',
    ]);
    for (const file of navigation) {
      for (const use of file.text.match(/<ScreenInsetsProvider\b[^>]*>/g) ??
        []) {
        expect(`${file.rel}: ${use}`).toMatch(/isFocused=/);
      }
    }
    for (const rel of [
      'navigation/stack/StackHostView.tsx',
      'navigation/tabs/TabsHostView.tsx',
    ]) {
      expect(FILES.find(file => file.rel === rel)!.text).toMatch(
        /<ScreenInsetsProvider\b[^>]*\bnativeBars\b/,
      );
    }
  });
});
