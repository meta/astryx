// Copyright (c) Meta Platforms, Inc. and affiliates.

// The font registry, derived from the font files (docs/architecture/app-shell.md §4.1.1): the files the manifest's
// `fonts` globs match are read — the OpenType `name` table (family, subfamily, PostScript name; the typographic family
// and subfamily when the vendor set them), `OS/2` (the weight class, the italic bit), `head` (the italic style bit) and
// `fvar` (a variable font's axes and named instances) — and become the faces the app registers: on iOS by PostScript name
// (`UIAppFonts` registers the files; CoreText exposes a variable font's named instances as faces), on Android by the
// file's stem (React Native's font manager loads `fonts/<family>.ttf` from the assets and, on API 28 and later, applies
// the weight to a variable font with `Typeface.create`). The JavaScript side gets the same list as `.astryx/fonts.json`
// (the pre-entry registers it; `@astryxdesign/react-native/shell` turns it into the library's `FontRegistry` for the
// running platform), so the native registration and the registry the themes resolve against come from one source, and
// a face added to the app's fonts folder reaches both without an edit. No third-party parser: the reader below covers
// exactly the tables named, on the sfnt layout every TrueType / OpenType / variable font has; a file it cannot read
// fails the run with the file's name.
'use strict';

const path = require('path');

/** The faces the library's FontRegistry addresses (its FontWeightValue), and the nearest the reader snaps a class to. */
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

/** `name` table ids the reader uses. */
const NAME = {family: 1, subfamily: 2, full: 4, postScript: 6, typographicFamily: 16, typographicSubfamily: 17};

/** `OS/2` fsSelection bits. */
const FS_ITALIC = 1 << 0;
const FS_OBLIQUE = 1 << 9;
/** `head` macStyle bits. */
const MAC_ITALIC = 1 << 1;

class FontReadError extends Error {}

/** The table directory of an sfnt (TrueType `0x00010000` / `true`, OpenType `OTTO`): tag → {offset, length}. */
function tableDirectory(buffer) {
  if (buffer.length < 12) throw new FontReadError('not a font file (too short for an sfnt header)');
  const tag = buffer.toString('latin1', 0, 4);
  if (tag === 'ttcf') throw new FontReadError('a TrueType collection (.ttc): register single-font files');
  if (!(buffer.readUInt32BE(0) === 0x00010000 || tag === 'OTTO' || tag === 'true')) throw new FontReadError(`not a TrueType or OpenType font (tag ${JSON.stringify(tag)})`);
  const count = buffer.readUInt16BE(4);
  const tables = new Map();
  for (let index = 0; index < count; index += 1) {
    const record = 12 + index * 16;
    if (record + 16 > buffer.length) throw new FontReadError('truncated table directory');
    const offset = buffer.readUInt32BE(record + 8);
    const length = buffer.readUInt32BE(record + 12);
    if (offset + length > buffer.length) throw new FontReadError(`table ${buffer.toString('latin1', record, record + 4)} lies outside the file`);
    tables.set(buffer.toString('latin1', record, record + 4), {offset, length});
  }
  return tables;
}

/**
 * The `name` table as id → string: the Windows Unicode BMP record (platform 3, encoding 1, English when there is one),
 * else the Macintosh Roman record (platform 1), else any Unicode record (platform 0). UTF-16BE for the Unicode
 * platforms, Mac Roman read as Latin-1 (the names the reader uses are ASCII in practice; a Mac-Roman-only name with
 * characters above 0x7F decodes as Latin-1, so an accented family name from a font with no Windows `name` records
 * comes out wrong — none of the fonts seen does that; a `warnings` line is not raised for it).
 */
function nameTable(buffer, table) {
  if (!table) throw new FontReadError('no name table');
  const base = table.offset;
  const count = buffer.readUInt16BE(base + 2);
  const strings = base + buffer.readUInt16BE(base + 4);
  const best = new Map(); // id → {rank, value}
  for (let index = 0; index < count; index += 1) {
    const record = base + 6 + index * 12;
    const platform = buffer.readUInt16BE(record);
    const encoding = buffer.readUInt16BE(record + 2);
    const language = buffer.readUInt16BE(record + 4);
    const id = buffer.readUInt16BE(record + 6);
    const length = buffer.readUInt16BE(record + 8);
    const offset = buffer.readUInt16BE(record + 10);
    const start = strings + offset;
    if (start + length > buffer.length) continue;
    const bytes = buffer.subarray(start, start + length);
    let rank;
    let value;
    if (platform === 3 && (encoding === 1 || encoding === 10)) {
      rank = language === 0x409 ? 4 : 3;
      value = utf16be(bytes);
    } else if (platform === 0) {
      rank = 2;
      value = utf16be(bytes);
    } else if (platform === 1 && encoding === 0) {
      rank = 1;
      value = bytes.toString('latin1');
    } else continue;
    const current = best.get(id);
    if (!current || rank > current.rank) best.set(id, {rank, value});
  }
  const names = new Map();
  for (const [id, {value}] of best) names.set(id, value.replace(/\0+$/, ''));
  return names;
}

function utf16be(bytes) {
  let out = '';
  for (let index = 0; index + 1 < bytes.length; index += 2) out += String.fromCharCode((bytes[index] << 8) | bytes[index + 1]);
  return out;
}

/** The variable font's axes and named instances (`fvar`), or null for a static font. */
function fvarTable(buffer, table, names) {
  if (!table) return null;
  const base = table.offset;
  const axesOffset = base + buffer.readUInt16BE(base + 4);
  const axisCount = buffer.readUInt16BE(base + 8);
  const axisSize = buffer.readUInt16BE(base + 10);
  const instanceCount = buffer.readUInt16BE(base + 12);
  const instanceSize = buffer.readUInt16BE(base + 14);
  const fixed = at => buffer.readInt32BE(at) / 65536;
  const axes = [];
  for (let index = 0; index < axisCount; index += 1) {
    const at = axesOffset + index * axisSize;
    axes.push({tag: buffer.toString('latin1', at, at + 4), min: fixed(at + 4), default: fixed(at + 8), max: fixed(at + 12)});
  }
  const instances = [];
  const instancesOffset = axesOffset + axisCount * axisSize;
  const hasPostScriptName = instanceSize >= axisCount * 4 + 6;
  for (let index = 0; index < instanceCount; index += 1) {
    const at = instancesOffset + index * instanceSize;
    const subfamilyId = buffer.readUInt16BE(at);
    const coordinates = {};
    axes.forEach((axis, axisIndex) => {
      coordinates[axis.tag] = fixed(at + 4 + axisIndex * 4);
    });
    const postScriptId = hasPostScriptName ? buffer.readUInt16BE(at + 4 + axisCount * 4) : 0xffff;
    instances.push({subfamily: names.get(subfamilyId) ?? null, postScriptName: postScriptId !== 0xffff ? (names.get(postScriptId) ?? null) : null, coordinates});
  }
  return {axes, instances};
}

/** The nearest FontRegistry weight for a weight class or a `wght` coordinate (ties go up; outside 100–900 clamps). */
function snapWeight(value) {
  const clamped = Math.min(900, Math.max(100, value));
  let best = WEIGHTS[0];
  for (const weight of WEIGHTS) if (Math.abs(weight - clamped) < Math.abs(best - clamped) || (Math.abs(weight - clamped) === Math.abs(best - clamped) && weight > best)) best = weight;
  return best;
}

/**
 * One font file as data: `{family, subfamily, postScriptName, weightClass, italic, variable}`. `family` is the typographic
 * family (name 16) when set — so "Fraunces" and "Fraunces 9pt" stay apart and a static family split into "Family" /
 * "Family Semibold" legacy names reunites — else the family (name 1). `italic` reads OS/2 fsSelection (italic or oblique),
 * head macStyle, and the subfamily words. `variable` is `fvar`'s data or null.
 */
function readFont(buffer, label = 'font') {
  try {
    const tables = tableDirectory(buffer);
    const names = nameTable(buffer, tables.get('name'));
    const os2 = tables.get('OS/2');
    const head = tables.get('head');
    const weightClass = os2 ? buffer.readUInt16BE(os2.offset + 4) : 400;
    const fsSelection = os2 && os2.length >= 64 ? buffer.readUInt16BE(os2.offset + 62) : 0;
    const macStyle = head ? buffer.readUInt16BE(head.offset + 44) : 0;
    const family = names.get(NAME.typographicFamily) || names.get(NAME.family);
    const subfamily = names.get(NAME.typographicSubfamily) || names.get(NAME.subfamily) || '';
    const postScriptName = names.get(NAME.postScript);
    if (!family) throw new FontReadError('no family name (name ids 1 / 16)');
    if (!postScriptName) throw new FontReadError('no PostScript name (name id 6)');
    const italic = Boolean(fsSelection & (FS_ITALIC | FS_OBLIQUE)) || Boolean(macStyle & MAC_ITALIC) || /\b(italic|oblique)\b/i.test(subfamily);
    return {family, subfamily, postScriptName, weightClass, italic, variable: fvarTable(buffer, tables.get('fvar'), names)};
  } catch (error) {
    if (error instanceof FontReadError) throw new Error(`${label}: ${error.message}`);
    throw new Error(`${label}: unreadable font (${error.message})`);
  }
}

/**
 * The faces a set of font files registers, sorted by family, style and weight: each `{file, family, style, weight,
 * postScriptName, variable}` — `file` is the file's stem (what Android loads the face by), `postScriptName` what iOS
 * does. A static file is one face. A variable file with a `wght` axis is one face per named instance that carries a
 * PostScript name (a face without one has no name iOS could register it under; it is reported), and when no instance
 * carries one, the default instance under the file's own PostScript name. Weights come from `OS/2` usWeightClass or
 * the instance's `wght` coordinate, snapped to the registry's hundreds (ties up; a value outside 100–900 clamps). Two
 * files registering one face (the same family, style and weight — the duplicate `UIAppFonts` entry iOS refuses, or the
 * same PostScript name twice) fail, naming both files. Returns `{faces, warnings}`: the faces, and one line per face
 * left out (an instance without a PostScript name) — never a thrown error for those.
 */
function deriveFontRegistry(files) {
  const faces = [];
  const warnings = [];
  for (const {path: file, buffer} of files) {
    const stem = path.basename(file).replace(/\.[^.]+$/, '');
    const font = readFont(buffer, file);
    const style = font.italic ? 'italic' : 'normal';
    const wght = font.variable?.axes.find(axis => axis.tag === 'wght');
    if (font.variable && wght) {
      const named = font.variable.instances.filter(instance => instance.postScriptName && typeof instance.coordinates.wght === 'number');
      for (const instance of font.variable.instances) {
        if (!instance.postScriptName) warnings.push(`${file}: the named instance ${JSON.stringify(instance.subfamily ?? '?')} carries no PostScript name (fvar postScriptNameID): iOS cannot register it as a face; it is left out`);
      }
      if (named.length) {
        for (const instance of named) {
          const instanceItalic = font.italic || /\b(italic|oblique)\b/i.test(instance.subfamily ?? '') || (typeof instance.coordinates.ital === 'number' && instance.coordinates.ital >= 0.5) || (typeof instance.coordinates.slnt === 'number' && instance.coordinates.slnt !== 0);
          faces.push({file: stem, family: font.family, style: instanceItalic ? 'italic' : 'normal', weight: snapWeight(instance.coordinates.wght), postScriptName: instance.postScriptName, variable: true});
        }
      } else {
        faces.push({file: stem, family: font.family, style, weight: snapWeight(wght.default), postScriptName: font.postScriptName, variable: true});
      }
    } else {
      faces.push({file: stem, family: font.family, style, weight: snapWeight(font.weightClass), postScriptName: font.postScriptName, variable: false});
    }
  }
  faces.sort((a, b) => a.family.localeCompare(b.family) || a.style.localeCompare(b.style) || a.weight - b.weight || a.postScriptName.localeCompare(b.postScriptName));
  const slots = new Map();
  const postScriptNames = new Map();
  for (const face of faces) {
    const slot = `${face.family} / ${face.style} / ${face.weight}`;
    const other = slots.get(slot);
    if (other && other.file !== face.file) throw new Error(`fonts: ${other.file} and ${face.file} both register ${face.family} ${face.style} ${face.weight} (${other.postScriptName}, ${face.postScriptName}): one file per face — the themes name a face by family and weight, and iOS refuses a font registered twice`);
    if (other && other.file === face.file && other.postScriptName !== face.postScriptName) throw new Error(`fonts: ${face.file} has two named instances at ${face.family} ${face.style} ${face.weight} (${other.postScriptName}, ${face.postScriptName}); the registry addresses one face per weight`);
    slots.set(slot, face);
    const seen = postScriptNames.get(face.postScriptName);
    if (seen && seen !== face.file) throw new Error(`fonts: ${seen} and ${face.file} both carry the PostScript name ${face.postScriptName}: iOS registers one of them (a duplicate UIAppFonts entry fails the launch); remove one`);
    postScriptNames.set(face.postScriptName, face.file);
  }
  return {faces: [...slots.values()], warnings};
}

/**
 * The family the library's default theme (Neutral) sets its body and heading text in: the generated iOS shell warms its
 * faces at launch (Info.plist `AstryxLaunchFonts`, read by AstryxFontWarmup) when the app registers them. Kept equal to
 * the generated Neutral theme's first body family by shell.test.cjs.
 */
const DEFAULT_LAUNCH_FAMILY = 'Figtree';

/**
 * The PostScript names of the faces the iOS shell warms at launch: the upright faces of the default theme's family the
 * app registers, by weight. Empty when the app registers none (the shell then warms the system font only).
 */
function launchFontNames(faces) {
  return faces.filter(face => face.family === DEFAULT_LAUNCH_FAMILY && face.style === 'normal').sort((a, b) => a.weight - b.weight).map(face => face.postScriptName);
}

/** The registry file's content for the faces: `.astryx/fonts.json`, the shape `@astryxdesign/react-native/shell` reads. */
function fontsManifest(faces) {
  return `${JSON.stringify({version: 1, faces}, null, 2)}\n`;
}

module.exports = {readFont, deriveFontRegistry, fontsManifest, launchFontNames, DEFAULT_LAUNCH_FAMILY, snapWeight, tableDirectory, nameTable, WEIGHTS};
