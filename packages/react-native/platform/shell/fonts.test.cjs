// Copyright (c) Meta Platforms, Inc. and affiliates.

// The font reader and the derived registry (platform/shell/fonts.js), on fonts built in memory (fonts.fixtures.cjs): a
// variable font with named instances, a static bold, an italic, the typographic family, the duplicate rules, the real
// Figtree file the example app bundles.
'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {test} = require('node:test');

const {deriveFontRegistry, readFont, snapWeight, fontsManifest} = require('./fonts');
const {staticFont, variableFont, sfnt, nameTable, os2Table, headTable} = require('./fonts.fixtures.cjs');

const {docAppRoot} = require('../../scripts/docApp.cjs');

// The example app's bundled fonts, when the checkout has the example app.
const APP_FONTS = docAppRoot() && path.join(docAppRoot(), 'assets/fonts');

test('a static font: family, subfamily, PostScript name, weight class and italic from the tables', () => {
  const bold = readFont(staticFont({family: 'Fixture Sans', subfamily: 'Bold', postScriptName: 'FixtureSans-Bold', weightClass: 700}), 'FixtureSans-Bold.ttf');
  assert.deepEqual(bold, {family: 'Fixture Sans', subfamily: 'Bold', postScriptName: 'FixtureSans-Bold', weightClass: 700, italic: false, variable: null});
  const italic = readFont(staticFont({family: 'Fixture Sans', subfamily: 'Italic', postScriptName: 'FixtureSans-Italic', weightClass: 400, italic: true}));
  assert.equal(italic.italic, true);
  // The typographic family (name 16) wins over a legacy family split by weight ("Fixture Sans SemiBold" / "Regular").
  const legacy = readFont(staticFont({family: 'Fixture Sans SemiBold', subfamily: 'Regular', postScriptName: 'FixtureSans-SemiBold', weightClass: 600, typographicFamily: 'Fixture Sans', typographicSubfamily: 'SemiBold'}));
  assert.equal(legacy.family, 'Fixture Sans');
  assert.equal(legacy.subfamily, 'SemiBold');
  // The subfamily's word marks an italic whose vendor set no style bits.
  const named = readFont(sfnt({name: nameTable({1: 'Fixture', 2: 'Light Italic', 6: 'Fixture-LightItalic'}), 'OS/2': os2Table({weightClass: 300}), head: headTable()}));
  assert.equal(named.italic, true);
});

test('a variable font: the wght axis and its named instances, with their PostScript names', () => {
  const font = readFont(variableFont({family: 'Fixture Var', postScriptName: 'FixtureVar-Regular', instances: [{subfamily: 'Regular', wght: 400, postScriptName: 'FixtureVar-Regular'}, {subfamily: 'Bold', wght: 700, postScriptName: 'FixtureVar-Bold'}]}));
  assert.deepEqual(font.variable.axes, [{tag: 'wght', min: 100, default: 400, max: 900}]);
  assert.deepEqual(font.variable.instances.map(instance => [instance.subfamily, instance.coordinates.wght, instance.postScriptName]), [['Regular', 400, 'FixtureVar-Regular'], ['Bold', 700, 'FixtureVar-Bold']]);
});

test('weights snap to the registry\'s hundreds (ties up), clamped to 100–900', () => {
  assert.deepEqual([350, 450, 0, 1200, 649, 650].map(snapWeight), [400, 500, 100, 900, 600, 700]);
});

test('the registry: one face per static file, one per named instance of a variable font, sorted; Android by stem, iOS by PostScript name', () => {
  const files = [
    {path: 'fonts/FixtureSans-Bold.ttf', buffer: staticFont({family: 'Fixture Sans', subfamily: 'Bold', postScriptName: 'FixtureSans-Bold', weightClass: 700})},
    {path: 'fonts/FixtureSans-Italic.ttf', buffer: staticFont({family: 'Fixture Sans', subfamily: 'Italic', postScriptName: 'FixtureSans-Italic', weightClass: 400, italic: true})},
    {path: 'fonts/FixtureSans-Regular.ttf', buffer: staticFont({family: 'Fixture Sans', subfamily: 'Regular', postScriptName: 'FixtureSans-Regular', weightClass: 400})},
    {path: 'fonts/FixtureVar.ttf', buffer: variableFont({family: 'Fixture Var', postScriptName: 'FixtureVar-Regular', instances: [{subfamily: 'Light', wght: 300, postScriptName: 'FixtureVar-Light'}, {subfamily: 'Regular', wght: 400, postScriptName: 'FixtureVar-Regular'}, {subfamily: 'Bold', wght: 700, postScriptName: 'FixtureVar-Bold'}, {subfamily: 'Hairline', wght: 100}]})},
  ];
  const {faces, warnings} = deriveFontRegistry(files);
  assert.deepEqual(faces, [
    {file: 'FixtureSans-Italic', family: 'Fixture Sans', style: 'italic', weight: 400, postScriptName: 'FixtureSans-Italic', variable: false},
    {file: 'FixtureSans-Regular', family: 'Fixture Sans', style: 'normal', weight: 400, postScriptName: 'FixtureSans-Regular', variable: false},
    {file: 'FixtureSans-Bold', family: 'Fixture Sans', style: 'normal', weight: 700, postScriptName: 'FixtureSans-Bold', variable: false},
    {file: 'FixtureVar', family: 'Fixture Var', style: 'normal', weight: 300, postScriptName: 'FixtureVar-Light', variable: true},
    {file: 'FixtureVar', family: 'Fixture Var', style: 'normal', weight: 400, postScriptName: 'FixtureVar-Regular', variable: true},
    {file: 'FixtureVar', family: 'Fixture Var', style: 'normal', weight: 700, postScriptName: 'FixtureVar-Bold', variable: true},
  ]);
  assert.deepEqual(warnings, ['fonts/FixtureVar.ttf: the named instance "Hairline" carries no PostScript name (fvar postScriptNameID): iOS cannot register it as a face; it is left out']);
  // A variable font whose instances carry no PostScript names registers its default instance only.
  const bare = deriveFontRegistry([{path: 'Bare.ttf', buffer: variableFont({family: 'Bare', postScriptName: 'Bare-Regular', instances: [{subfamily: 'Regular', wght: 400}, {subfamily: 'Bold', wght: 700}]})}]);
  assert.deepEqual(bare.faces.map(face => [face.weight, face.postScriptName]), [[400, 'Bare-Regular']]);
  // An italic instance of a variable font (an `ital` axis, or the instance's name) is an italic face.
  const italicVar = deriveFontRegistry([{path: 'Both.ttf', buffer: variableFont({family: 'Both', postScriptName: 'Both-Regular', extraAxes: [{tag: 'ital', min: 0, default: 0, max: 1}], instances: [{subfamily: 'Regular', wght: 400, postScriptName: 'Both-Regular'}, {subfamily: 'Italic', wght: 400, postScriptName: 'Both-Italic', coordinates: {ital: 1}}]})}]);
  assert.deepEqual(italicVar.faces.map(face => [face.style, face.postScriptName]), [['italic', 'Both-Italic'], ['normal', 'Both-Regular']]);
  // The manifest file: version + faces.
  assert.deepEqual(JSON.parse(fontsManifest(faces)), {version: 1, faces});
});

test('two files for one face, or one PostScript name in two files, fail naming both files', () => {
  const regular = staticFont({family: 'Dup', subfamily: 'Regular', postScriptName: 'Dup-Regular', weightClass: 400});
  assert.throws(() => deriveFontRegistry([{path: 'Dup-400.ttf', buffer: regular}, {path: 'Dup-Regular.ttf', buffer: regular}]), /Dup-400 and Dup-Regular both register Dup normal 400/);
  const otherName = staticFont({family: 'Dup', subfamily: 'Book', postScriptName: 'Dup-Book', weightClass: 400});
  assert.throws(() => deriveFontRegistry([{path: 'Dup-Book.ttf', buffer: otherName}, {path: 'Dup-Regular.ttf', buffer: regular}]), /Dup-Book and Dup-Regular both register Dup normal 400/);
  // The same slot in italic is a different face: no clash.
  const italic = staticFont({family: 'Dup', subfamily: 'Italic', postScriptName: 'Dup-Italic', weightClass: 400, italic: true});
  assert.equal(deriveFontRegistry([{path: 'Dup-Italic.ttf', buffer: italic}, {path: 'Dup-Regular.ttf', buffer: regular}]).faces.length, 2);
});

test('a file that is not a font, a collection, or a font without names fails with the file named', () => {
  assert.throws(() => readFont(Buffer.from('not a font at all, just text'), 'notes.txt'), /notes.txt: not a TrueType or OpenType font/);
  assert.throws(() => readFont(Buffer.concat([Buffer.from('ttcf'), Buffer.alloc(12)]), 'Many.ttc'), /Many.ttc: a TrueType collection/);
  assert.throws(() => readFont(sfnt({'OS/2': os2Table(), head: headTable()}), 'NoNames.ttf'), /NoNames.ttf: no name table/);
  assert.throws(() => readFont(sfnt({name: nameTable({1: 'Family', 2: 'Regular'}), head: headTable()}), 'NoPS.ttf'), /NoPS.ttf: no PostScript name/);
});

test('the example app\'s bundled fonts derive to the table the embedder ships', {skip: !APP_FONTS && 'no example app in this checkout'}, () => {
  const files = fs.readdirSync(APP_FONTS).filter(name => name.endsWith('.ttf') && !/^Figtree-\d00\.ttf$/.test(name)).sort().map(name => ({path: path.join(APP_FONTS, name), buffer: fs.readFileSync(path.join(APP_FONTS, name))}));
  const {faces, warnings} = deriveFontRegistry(files);
  assert.deepEqual(warnings, []);
  const registry = {};
  for (const face of faces) {
    assert.equal(face.style, 'normal', `${face.file}: the app bundles no italics`);
    assert.equal(face.file, face.postScriptName, `${face.file}: the app's convention — the file stem is the PostScript name — holds, so Android and iOS address one name`);
    (registry[face.family] ??= {})[face.weight] = face.postScriptName;
  }
  assert.deepEqual(registry.Figtree, {400: 'Figtree-Regular', 500: 'Figtree-Medium', 600: 'Figtree-SemiBold', 700: 'Figtree-Bold', 800: 'Figtree-ExtraBold'});
  assert.deepEqual(registry['Crimson Text'], {400: 'CrimsonText-Regular', 600: 'CrimsonText-SemiBold', 700: 'CrimsonText-Bold'});
  assert.deepEqual(registry['Playwrite US Trad'], {400: 'PlaywriteUSTrad-Regular'});
  assert.equal(Object.keys(registry).length, 13);
  // The Figtree-?00 copies the app excludes from its manifest are the duplicates the rule refuses.
  const withCopies = [...files, {path: path.join(APP_FONTS, 'Figtree-400.ttf'), buffer: fs.readFileSync(path.join(APP_FONTS, 'Figtree-400.ttf'))}];
  assert.throws(() => deriveFontRegistry(withCopies), /Figtree-(400|Regular) and Figtree-(Regular|400) both register Figtree normal 400/);
});
