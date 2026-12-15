// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Icon names, resolution order and the mirrored list. */
import {SYMBOL_NAMES} from '../platform/capabilities/symbolNames';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {
  glyphScene,
  ICON_GLYPHS,
  ICON_WEIGHT_STROKE,
  THEME_ICON_GLYPHS,
  themeGlyph,
  THEMES_WITH_OWN_GLYPHS,
} from './glyphs';
import {MIRRORED_ICONS, isMirroredIcon} from './mirrored';
import {
  ADDITION_ICON_NAMES,
  BUILTIN_ICON_NAMES,
  CORE_ICON_NAMES,
  isBuiltinIconName,
} from './registry';
import {createIconResolver, missingIconMessage} from './resolver';

/** A glyph's geometry, for identity checks (the shared table hoists one object per distinct glyph). */
const paths = (name: string, themeName = 'neutral') =>
  themeGlyph(name, themeName)!.shapes.map(shape => shape.path);
/** A glyph's shapes with their paint flags: a filled variant may share the outline's path and differ only in `fill`. */
const shapes = (name: string) => themeGlyph(name, 'neutral')!.shapes;

describe('icons', () => {
  it('generates core’s 30 semantic names, and Neutral covers each plus numberInput:stepperDown', () => {
    expect(CORE_ICON_NAMES).toHaveLength(30);
    for (const name of BUILTIN_ICON_NAMES) {
      expect(ICON_GLYPHS[name]).toBeDefined();
    }
    expect(ICON_GLYPHS['numberInput:stepperDown']).toBeDefined();
    expect(isBuiltinIconName('close')).toBe(true);
    expect(isBuiltinIconName('numberInput:stepperDown')).toBe(false);
  });

  it("adds the library's everyday names after core's (LIBRARY ADDITION, gap wave 2), none of them a core name", () => {
    expect(BUILTIN_ICON_NAMES).toEqual([
      ...CORE_ICON_NAMES,
      ...ADDITION_ICON_NAMES,
    ]);
    expect([...ADDITION_ICON_NAMES].sort()).toEqual(
      [
        'bell',
        'bookmark',
        'camera',
        'compose',
        'directions',
        'heart',
        'home',
        'layers',
        'location',
        'moreVertical',
        'next',
        'pause',
        'person',
        'phone',
        'photo',
        'pin',
        'play',
        'plus',
        'previous',
        'repeat',
        'reply',
        'send',
        'share',
        'shuffle',
        'trash',
        'video',
        // M3: archive ("Archive project" drew a placeholder square)
        'archive',
        // gap wave 3: social, media, maps
        'comment',
        'create',
        'grid',
        'tag',
        'heartFill',
        'bookmarkFill',
        'queue',
        'lyrics',
        'audioOutput',
        'speaker',
        'speakerWave',
        'turnLeft',
        'turnRight',
        'walk',
        'car',
        'transit',
        // gap wave 4: feedback thumbs and their filled pairs
        'thumbsUp',
        'thumbsUpFill',
        'thumbsDown',
        'thumbsDownFill',
        // FileInput: a document and a folder
        'file',
        'folder',
        // QR scanner: torch toggle and no-camera state
        'flashlight',
        'flashlightOff',
        'cameraOff',
        'seekBack',
        'seekForward',
        'pictureInPicture',
        'enterFullscreen',
        'exitFullscreen',
        // File kinds and a file library's places and actions
        'fileText',
        'table',
        'film',
        'audioLines',
        'globe',
        'shapes',
        'lock',
        'link',
        'download',
        'eye',
        'settings',
        'users',
        // demo-board twin: the core's icon names AstryxKit draws with SF Symbols
        'chart',
        'inbox',
        'cart',
        'bag',
        'star',
        'starFill',
        'mail',
        'sparkle',
        'flag',
        'bolt',
        'undo',
        'refresh',
        'history',
        'creditCard',
        'wallet',
        'banknote',
        'truck',
        'mapPin',
        'diagram',
        'paperclip',
        'smiley',
        'atSign',
        'minus',
        'list',
        'arrowRight',
        // File kind glyphs: the rest of the web's KIND_ICON (DOC, EXCALIDRAW, ELEMENT, SITE, SHEET, ARCHIVE, PDF, DATA)
        'notebookText',
        'penTool',
        'component',
        'layoutTemplate',
        'sheet',
        'fileArchive',
        'fileTypeCorner',
        'table2',
        // PasteButton's fallback glyph
        'paste',
        // Android's Back (Material's arrow_back)
        'arrowLeft',
      ].sort(),
    );
    for (const name of ADDITION_ICON_NAMES) {
      expect((CORE_ICON_NAMES as readonly string[]).includes(name)).toBe(false);
      expect(isBuiltinIconName(name)).toBe(true);
      expect(ICON_GLYPHS[name]).toBeDefined();
    }
    // Concepts core already names are not added twice.
    for (const name of ['filter', 'mic', 'more', 'moreHorizontal']) {
      expect((ADDITION_ICON_NAMES as readonly string[]).includes(name)).toBe(
        false,
      );
    }
  });

  it('gap wave 3: each filled variant is its own glyph (a fill, not the outline’s strokes); turn arrows and media glyphs never mirror; every theme covers the new names', () => {
    expect(shapes('heartFill')).not.toEqual(shapes('heart'));
    expect(ICON_GLYPHS.heartFill!.shapes.some(shape => shape.fill)).toBe(true);
    expect(ICON_GLYPHS.heart!.shapes.some(shape => shape.fill)).toBe(false);
    expect(shapes('bookmarkFill')).not.toEqual(shapes('bookmark'));
    for (const name of [
      'turnLeft',
      'turnRight',
      'queue',
      'speaker',
      'speakerWave',
      'audioOutput',
    ] as const) {
      expect([name, isMirroredIcon(name, true)]).toEqual([name, false]);
    }
    for (const {name} of ASTRYX_THEMES) {
      for (const icon of [
        'comment',
        'heartFill',
        'queue',
        'transit',
        'turnRight',
      ] as const) {
        expect([name, icon, themeGlyph(icon, name) !== undefined]).toEqual([
          name,
          icon,
          true,
        ]);
      }
    }
  });

  it('gap wave 4: the thumbs are their own glyphs, filled pairs differ from their outlines, none mirror', () => {
    expect(shapes('thumbsUpFill')).not.toEqual(shapes('thumbsUp'));
    expect(shapes('thumbsDownFill')).not.toEqual(shapes('thumbsDown'));
    expect(paths('thumbsUp')).not.toEqual(paths('thumbsDown'));
    for (const name of [
      'thumbsUp',
      'thumbsUpFill',
      'thumbsDown',
      'thumbsDownFill',
    ] as const) {
      expect([name, isMirroredIcon(name, true)]).toEqual([name, false]);
    }
  });

  it('File kind glyphs: each is its own glyph in every theme, none mirror, and each has platform symbol names', () => {
    const kindGlyphs = [
      'notebookText',
      'penTool',
      'component',
      'layoutTemplate',
      'sheet',
      'fileArchive',
      'fileTypeCorner',
      'table2',
    ] as const;
    // table2 and sheet are Lucide glyphs of their own, not `table` drawn again; fileArchive is not the `archive` box.
    expect(
      new Set(
        [...kindGlyphs, 'table', 'archive', 'file'].map(name =>
          JSON.stringify(paths(name)),
        ),
      ).size,
    ).toBe(kindGlyphs.length + 3);
    for (const {name} of ASTRYX_THEMES) {
      for (const icon of kindGlyphs) {
        expect([name, icon, themeGlyph(icon, name) !== undefined]).toEqual([
          name,
          icon,
          true,
        ]);
      }
    }
    for (const icon of kindGlyphs) {
      expect([icon, isMirroredIcon(icon, true)]).toEqual([icon, false]);
      // fileTypeCorner has no faithful SF Symbol (doc.richtext reads as rich text): iOS keeps the mask.
      expect([
        icon,
        SYMBOL_NAMES[icon].ios !== null,
        SYMBOL_NAMES[icon].android !== null,
      ]).toEqual([icon, icon !== 'fileTypeCorner', true]);
    }
    // SHEET and DATA stay apart under the Symbols engine too.
    expect(SYMBOL_NAMES.sheet.ios?.name).not.toBe(
      SYMBOL_NAMES.table2.ios?.name,
    );
  });

  it('the table builds a glyph on its first read only and hands back the same object after (the first icon builds one glyph, not all of them)', () => {
    jest.isolateModules(() => {
      const {ICON_GLYPHS: fresh} =
        require('./generated/iconPaths') as typeof import('./generated/iconPaths');
      const names = Object.keys(fresh);
      const unbuilt = () =>
        names.filter(
          name =>
            typeof Object.getOwnPropertyDescriptor(fresh, name)?.get ===
            'function',
        );
      expect(names.length).toBeGreaterThan(100);
      expect(unbuilt()).toEqual(names);
      const close = fresh.close;
      expect(close?.shapes.length).toBeGreaterThan(0);
      expect(fresh.close).toBe(close);
      expect(Object.getOwnPropertyDescriptor(fresh, 'close')).toMatchObject({
        value: close,
        enumerable: true,
        writable: false,
      });
      expect(unbuilt()).toEqual(names.filter(name => name !== 'close'));
      // The built glyph is the same data whichever way it is read.
      expect(JSON.parse(JSON.stringify(fresh.close))).toEqual(close);
    });
    // Frozen before a read: the getter stays and still hands back one glyph.
    jest.isolateModules(() => {
      const {ICON_GLYPHS: frozen} =
        require('./generated/iconPaths') as typeof import('./generated/iconPaths');
      Object.freeze(frozen);
      const check = frozen.check;
      expect(check?.shapes.length).toBeGreaterThan(0);
      expect(frozen.check).toBe(check);
    });
  });

  it('resolves native asset → app registration → glyph table → undefined', () => {
    const app = {uri: 'app'};
    const brand = {uri: 'brand'};
    const resolver = createIconResolver({
      icons: {close: app, brandSearch: brand},
      nativeTheme: {
        icons: {
          search: {assetName: 'brandSearch'},
          copy: {assetName: 'missing'},
        },
      },
      themeName: 'neutral',
    });
    expect(resolver.resolve('search')).toEqual({kind: 'image', source: brand});
    expect(resolver.resolve('close')).toEqual({kind: 'image', source: app});
    expect(resolver.resolve('check')).toEqual({
      kind: 'glyph',
      glyph: ICON_GLYPHS.check,
    });
    expect(resolver.resolve('copy')).toBeUndefined();
    expect(resolver.resolve('x:y')).toBeUndefined();
    expect(
      missingIconMessage('copy', {icons: {copy: {assetName: 'missing'}}}),
    ).toBe('Astryx has no icon asset named "missing" (for icon "copy")');
    expect(missingIconMessage('x:y')).toBe('Astryx has no icon named "x:y"');
  });

  it('the shared glyph table covers every built-in name for every theme, core token defaults (the internal base layer, no provider) and any custom theme; the glyphs are well-formed', () => {
    expect(Object.keys(ICON_GLYPHS).sort()).toEqual(
      [...BUILTIN_ICON_NAMES, 'numberInput:stepperDown'].sort(),
    );
    expect(createIconResolver({themeName: 'default'}).resolve('close')).toEqual(
      {kind: 'glyph', glyph: ICON_GLYPHS.close},
    );
    expect(
      createIconResolver({themeName: 'probe-without-icons'}).resolve('close'),
    ).toEqual({kind: 'glyph', glyph: ICON_GLYPHS.close});
    for (const {name: themeName} of ASTRYX_THEMES) {
      for (const name of BUILTIN_ICON_NAMES) {
        expect(createIconResolver({themeName}).resolve(name)?.kind).toBe(
          'glyph',
        );
      }
    }
    for (const [name, glyph] of Object.entries(ICON_GLYPHS)) {
      expect([name, glyph.shapes.length > 0]).toEqual([name, true]);
      for (const shape of glyph.shapes) {
        expect([name, shape.stroke === true || shape.fill === true]).toEqual([
          name,
          true,
        ]);
        expect([
          name,
          shape.path.length > 0,
          shape.path.every(Number.isFinite),
        ]).toEqual([name, true, true]);
      }
    }
  });

  it("a theme's own glyphs: only where its registry differs from the shared table (every published theme redraws calendar from a newer Lucide); the rest is shared", () => {
    expect([...THEMES_WITH_OWN_GLYPHS].sort()).toEqual([
      'butter',
      'chocolate',
      'gothic',
      'matcha',
      'stone',
      'y2k',
    ]);
    for (const themeName of THEMES_WITH_OWN_GLYPHS) {
      const own = THEME_ICON_GLYPHS[themeName]!;
      expect([themeName, Object.keys(own)]).toEqual([themeName, ['calendar']]);
      expect(paths('calendar', themeName)).not.toEqual(
        paths('calendar', 'neutral'),
      );
      expect(themeGlyph('close', themeName)).toBe(ICON_GLYPHS.close);
    }
  });

  it('glyphScene: the glyph as wire version 1 in the 24 box, paints in the icon colour, stroke width by weight; null for a colour with no hex form', () => {
    const scene = glyphScene(ICON_GLYPHS.check!, '#112233', 'bold')!;
    expect(scene).toMatchObject({
      version: 1,
      viewBox: [0, 0, 24, 24],
      fit: 'meet',
      alignX: 0.5,
      alignY: 0.5,
    });
    expect(scene.shapes).toEqual([
      {
        path: ICON_GLYPHS.check!.shapes[0]!.path,
        stroke: '#112233ff',
        strokeWidth: ICON_WEIGHT_STROKE.bold,
        strokeCap: 'round',
        strokeJoin: 'round',
      },
    ]);
    expect(glyphScene(ICON_GLYPHS.check!, '#112233')!.shapes[0]).toMatchObject({
      strokeWidth: 2,
    });
    const filled = glyphScene(ICON_GLYPHS.heartFill!, '#112233')!;
    expect(
      filled.shapes.some(
        shape => shape.type !== 'group' && shape.fill === '#112233ff',
      ),
    ).toBe(true);
    expect(glyphScene(ICON_GLYPHS.check!, {semantic: ['label']})).toBeNull();
  });

  it('mirrors directional icons under RTL only', () => {
    expect([...MIRRORED_ICONS].sort()).toEqual([
      'arrowLeft',
      'arrowRight',
      'chevronLeft',
      'chevronRight',
      'chevronsLeft',
      'chevronsRight',
      'externalLink',
      'reply',
      'undo',
    ]);
    expect(isMirroredIcon('play', true)).toBe(false);
    expect(isMirroredIcon('chevronLeft', true)).toBe(true);
    expect(isMirroredIcon('chevronLeft', false)).toBe(false);
    expect(isMirroredIcon('arrowUp', true)).toBe(false);
  });
});
