// Copyright (c) Meta Platforms, Inc. and affiliates.

// Test support: minimal TrueType files built in memory for the font reader's tests (platform/shell/fonts.js) — the sfnt
// directory and exactly the tables the reader uses (`name`, `OS/2`, `head`, optionally `fvar`), no glyphs. Checksums
// are not computed: the reader does not verify them, and nothing rasterises these.
'use strict';

/** A `name` table (format 0) with Windows Unicode BMP English records for the given ids. */
function nameTable(names) {
  const entries = Object.entries(names).map(([id, value]) => [Number(id), Buffer.from(value, 'utf16le').swap16()]).sort((a, b) => a[0] - b[0]);
  const records = Buffer.alloc(entries.length * 12);
  let offset = 0;
  const strings = [];
  entries.forEach(([id, bytes], index) => {
    const at = index * 12;
    records.writeUInt16BE(3, at);
    records.writeUInt16BE(1, at + 2);
    records.writeUInt16BE(0x409, at + 4);
    records.writeUInt16BE(id, at + 6);
    records.writeUInt16BE(bytes.length, at + 8);
    records.writeUInt16BE(offset, at + 10);
    strings.push(bytes);
    offset += bytes.length;
  });
  const header = Buffer.alloc(6);
  header.writeUInt16BE(0, 0);
  header.writeUInt16BE(entries.length, 2);
  header.writeUInt16BE(6 + records.length, 4);
  return Buffer.concat([header, records, ...strings]);
}

/** An `OS/2` table (version 4 length) with the weight class and fsSelection. */
function os2Table({weightClass = 400, italic = false, oblique = false} = {}) {
  const table = Buffer.alloc(96);
  table.writeUInt16BE(4, 0);
  table.writeUInt16BE(weightClass, 4);
  table.writeUInt16BE(5, 6); // usWidthClass: medium
  table.writeUInt16BE((italic ? 1 : 0) | (oblique ? 1 << 9 : 0), 62);
  return table;
}

/** A `head` table with macStyle. */
function headTable({italic = false, bold = false} = {}) {
  const table = Buffer.alloc(54);
  table.writeUInt32BE(0x00010000, 0);
  table.writeUInt32BE(0x5f0f3cf5, 12); // magic
  table.writeUInt16BE(1000, 18); // unitsPerEm
  table.writeUInt16BE((bold ? 1 : 0) | (italic ? 2 : 0), 44);
  return table;
}

const fixed = value => {
  const out = Buffer.alloc(4);
  out.writeInt32BE(Math.round(value * 65536), 0);
  return out;
};

/**
 * An `fvar` table: `axes` [{tag, min, default, max, nameId}], `instances` [{subfamilyNameId, coordinates: {tag: value},
 * postScriptNameId?}] — with `postScriptNameId` on any instance every instance record carries the field (0xFFFF = none).
 */
function fvarTable(axes, instances) {
  const withPostScript = instances.some(instance => instance.postScriptNameId !== undefined);
  const axisSize = 20;
  const instanceSize = axes.length * 4 + 4 + (withPostScript ? 2 : 0);
  const header = Buffer.alloc(16);
  header.writeUInt16BE(1, 0);
  header.writeUInt16BE(0, 2);
  header.writeUInt16BE(16, 4);
  header.writeUInt16BE(2, 6);
  header.writeUInt16BE(axes.length, 8);
  header.writeUInt16BE(axisSize, 10);
  header.writeUInt16BE(instances.length, 12);
  header.writeUInt16BE(instanceSize, 14);
  const axisRecords = axes.map(axis => {
    const flags = Buffer.alloc(2);
    const nameId = Buffer.alloc(2);
    nameId.writeUInt16BE(axis.nameId ?? 256, 0);
    return Buffer.concat([Buffer.from(axis.tag, 'latin1'), fixed(axis.min), fixed(axis.default), fixed(axis.max), flags, nameId]);
  });
  const instanceRecords = instances.map(instance => {
    const head = Buffer.alloc(4);
    head.writeUInt16BE(instance.subfamilyNameId, 0);
    const coordinates = axes.map(axis => fixed(instance.coordinates[axis.tag] ?? axis.default));
    const tail = withPostScript ? Buffer.alloc(2) : Buffer.alloc(0);
    if (withPostScript) tail.writeUInt16BE(instance.postScriptNameId ?? 0xffff, 0);
    return Buffer.concat([head, ...coordinates, tail]);
  });
  return Buffer.concat([header, ...axisRecords, ...instanceRecords]);
}

/** An sfnt (TrueType version 1.0) holding the given tables (tag → Buffer), 4-byte aligned. */
function sfnt(tables) {
  const tags = Object.keys(tables).sort();
  const header = Buffer.alloc(12);
  header.writeUInt32BE(0x00010000, 0);
  header.writeUInt16BE(tags.length, 4);
  const directory = Buffer.alloc(tags.length * 16);
  let offset = 12 + directory.length;
  const chunks = [];
  tags.forEach((tag, index) => {
    const data = tables[tag];
    const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
    directory.write(tag, index * 16, 4, 'latin1');
    directory.writeUInt32BE(0, index * 16 + 4);
    directory.writeUInt32BE(offset, index * 16 + 8);
    directory.writeUInt32BE(data.length, index * 16 + 12);
    chunks.push(padded);
    offset += padded.length;
  });
  return Buffer.concat([header, directory, ...chunks]);
}

/** A static face: family, subfamily, PostScript name, weight class, italic (fsSelection + macStyle), optional typographic names. */
function staticFont({family, subfamily = 'Regular', postScriptName, weightClass = 400, italic = false, typographicFamily, typographicSubfamily}) {
  const names = {1: family, 2: subfamily, 4: `${family} ${subfamily}`, 6: postScriptName};
  if (typographicFamily) names[16] = typographicFamily;
  if (typographicSubfamily) names[17] = typographicSubfamily;
  return sfnt({name: nameTable(names), 'OS/2': os2Table({weightClass, italic}), head: headTable({italic, bold: weightClass >= 600})});
}

/**
 * A variable face with a `wght` axis and named instances: `instances` [{subfamily, wght, postScriptName?}]; an instance
 * without `postScriptName` has none in the font (0xFFFF). `extraAxes` adds axes (an `ital` axis for an italic instance).
 */
function variableFont({family, postScriptName, instances, min = 100, max = 900, defaultWeight = 400, italic = false, extraAxes = []}) {
  const names = {1: family, 2: 'Regular', 4: `${family} Regular`, 6: postScriptName, 256: 'Weight'};
  let nextId = 300;
  const fvarInstances = instances.map(instance => {
    const subfamilyNameId = nextId++;
    names[subfamilyNameId] = instance.subfamily;
    const record = {subfamilyNameId, coordinates: {wght: instance.wght, ...(instance.coordinates ?? {})}};
    if (instance.postScriptName) {
      record.postScriptNameId = nextId++;
      names[record.postScriptNameId] = instance.postScriptName;
    } else if (instances.some(other => other.postScriptName)) record.postScriptNameId = 0xffff;
    return record;
  });
  const axes = [{tag: 'wght', min, default: defaultWeight, max, nameId: 256}, ...extraAxes];
  return sfnt({name: nameTable(names), 'OS/2': os2Table({weightClass: defaultWeight, italic}), head: headTable({italic}), fvar: fvarTable(axes, fvarInstances)});
}

module.exports = {staticFont, variableFont, sfnt, nameTable, os2Table, headTable, fvarTable};
