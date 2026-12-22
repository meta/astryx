// Copyright (c) Meta Platforms, Inc. and affiliates.

// The PNG reader/writer/resampler (png.js) and the icon derivation (icon.js): one 1024×1024 PNG → the iOS single-size
// icon set and the Android launcher bitmaps, deterministic, with the source checks the stores would otherwise make later.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {test} = require('node:test');

const {decodePng, encodePng, resample, circleMasked} = require('./png');
const {deriveIcons, ANDROID_DENSITIES} = require('./icon');

/** A `size`² RGBA image: a two-colour quadrant pattern (sharp edges, so resampling is checkable), opaque unless `alpha` is given per corner. */
function pattern(size, {alpha = 255} = {}) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = (y * size + x) * 4;
      const left = x < size / 2;
      const top = y < size / 2;
      data[i] = left ? 200 : 40;
      data[i + 1] = top ? 160 : 60;
      data[i + 2] = left === top ? 220 : 20;
      data[i + 3] = alpha;
    }
  }
  return {width: size, height: size, data, hasAlpha: alpha !== 255};
}

/** A PNG with `colorType`, 8-bit, from RGBA pixels (the writer only emits 6 and 2; the reader must take 0/3/4 too). */
function pngOf(image, colorType, {interlace = 0, bitDepth = 8} = {}) {
  const {width, height, data} = image;
  const channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[colorType];
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  const palette = [];
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = y % 5; // every filter type in turn: None, Sub, Up, Average, Paeth (the reader unfilters them)
    for (let x = 0; x < width; x += 1) {
      const s = (y * width + x) * 4;
      const d = y * (stride + 1) + 1 + x * channels;
      const grey = Math.round(0.299 * data[s] + 0.587 * data[s + 1] + 0.114 * data[s + 2]);
      if (colorType === 0) raw[d] = grey;
      else if (colorType === 4) {
        raw[d] = grey;
        raw[d + 1] = data[s + 3];
      } else if (colorType === 3) {
        const key = `${data[s]},${data[s + 1]},${data[s + 2]}`;
        let index = palette.indexOf(key);
        if (index < 0) index = palette.push(key) - 1;
        raw[d] = index;
      } else {
        raw[d] = data[s];
        raw[d + 1] = data[s + 1];
        raw[d + 2] = data[s + 2];
        if (colorType === 6) raw[d + 3] = data[s + 3];
      }
    }
  }
  // Apply the filters forward (the reader reverses them); the pattern's rows are what we filter.
  const filtered = Buffer.from(raw);
  for (let y = 0; y < height; y += 1) {
    const filter = filtered[y * (stride + 1)];
    for (let i = 0; i < stride; i += 1) {
      const cur = raw[y * (stride + 1) + 1 + i];
      const a = i >= channels ? raw[y * (stride + 1) + 1 + i - channels] : 0;
      const b = y ? raw[(y - 1) * (stride + 1) + 1 + i] : 0;
      const c = y && i >= channels ? raw[(y - 1) * (stride + 1) + 1 + i - channels] : 0;
      let predicted = 0;
      if (filter === 1) predicted = a;
      else if (filter === 2) predicted = b;
      else if (filter === 3) predicted = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        predicted = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      filtered[y * (stride + 1) + 1 + i] = (cur - predicted) & 0xff;
    }
  }
  const chunk = (type, body) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length, 0);
    const typed = Buffer.concat([Buffer.from(type, 'latin1'), body]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(typed) >>> 0, 0);
    return Buffer.concat([length, typed, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = bitDepth;
  ihdr[9] = colorType;
  ihdr[12] = interlace;
  const chunks = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)];
  if (colorType === 3) chunks.push(chunk('PLTE', Buffer.from(palette.flatMap(key => key.split(',').map(Number)))));
  chunks.push(chunk('IDAT', zlib.deflateSync(filtered)), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(chunks);
}

const SOURCE = pattern(1024);
const SOURCE_PNG = encodePng(SOURCE);

test('png: the writer round-trips through the reader, and the reader takes every 8-bit colour type with every filter type', () => {
  const image = pattern(64);
  const back = decodePng(encodePng(image), 'rt');
  assert.deepEqual([back.width, back.height, back.hasAlpha], [64, 64, false]);
  assert.ok(Buffer.from(back.data).equals(Buffer.from(image.data)));
  const rgb = decodePng(encodePng(image, {alpha: false}), 'rgb');
  assert.ok(Buffer.from(rgb.data).equals(Buffer.from(image.data)), 'an opaque image written as RGB reads back the same (alpha 255)');
  for (const colorType of [2, 3, 6]) {
    const read = decodePng(pngOf(image, colorType), `type ${colorType}`);
    assert.ok(Buffer.from(read.data).equals(Buffer.from(image.data)), `colour type ${colorType} reads back exactly`);
  }
  for (const colorType of [0, 4]) {
    const read = decodePng(pngOf(image, colorType), `type ${colorType}`);
    assert.equal(read.data[0], read.data[1], 'greyscale reads as equal channels');
    assert.equal(read.data[3], 255);
  }
  const translucent = pattern(8, {alpha: 128});
  assert.equal(decodePng(pngOf(translucent, 6), 'rgba').hasAlpha, true);
  assert.equal(decodePng(pngOf(translucent, 4), 'ga').hasAlpha, true);
  // What the reader refuses, by name.
  assert.throws(() => decodePng(pngOf(image, 6, {interlace: 1}), 'i'), /i: interlaced \(Adam7\): export the icon without interlacing/);
  assert.throws(() => decodePng(pngOf(image, 6, {bitDepth: 16}), 'd'), /d: 16-bit samples: export the icon as an 8-bit PNG/);
  assert.throws(() => decodePng(Buffer.from('not a png at all'), 'x'), /x: not a PNG file/);
  // Deterministic bytes.
  assert.ok(encodePng(image).equals(encodePng(image)));
});

test('png: the area average keeps flat regions exact and blends only across the edge; the circle mask clears the corners and keeps the centre', () => {
  const small = resample(SOURCE, 192);
  assert.deepEqual([small.width, small.height, small.hasAlpha], [192, 192, false]);
  const px = (image, x, y) => Array.from(image.data.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4));
  assert.deepEqual(px(small, 10, 10), [200, 160, 220, 255], 'top-left quadrant is flat');
  assert.deepEqual(px(small, 180, 180), [40, 60, 220, 255], 'bottom-right quadrant is flat');
  assert.deepEqual(px(small, 180, 10), [40, 160, 20, 255]);
  // An even size puts the pattern's midline on a pixel boundary (nothing blends); an odd one (1024 → 75) straddles it:
  // the straddling pixel is a blend of both sides, its neighbours are not.
  assert.deepEqual(px(small, 95, 10), [200, 160, 220, 255]);
  assert.deepEqual(px(small, 96, 10), [40, 160, 20, 255]);
  const odd = resample(SOURCE, 75);
  const edge = px(odd, 37, 5);
  assert.ok(edge[0] > 40 && edge[0] < 200, `the straddling pixel blends (${edge})`);
  assert.deepEqual(px(odd, 36, 5), [200, 160, 220, 255]);
  assert.deepEqual(px(odd, 38, 5), [40, 160, 20, 255]);
  // Exact ratios (1024 → 128) blend nothing.
  const eighth = resample(SOURCE, 128);
  assert.deepEqual(px(eighth, 63, 5), [200, 160, 220, 255]);
  assert.deepEqual(px(eighth, 64, 5), [40, 160, 20, 255]);
  const round = circleMasked(small);
  assert.equal(round.hasAlpha, true);
  assert.equal(px(round, 0, 0)[3], 0, 'a corner is outside the circle');
  assert.equal(px(round, 96, 96)[3], 255, 'the centre is inside');
  assert.equal(px(round, 96, 0)[3], 255, 'the top middle touches the circle');
  // The rim is anti-aliased: pixels the circle crosses get a partial alpha (the exact pixels depend on where the
  // circle meets the grid; on the ring of radius 96 about a quarter of the pixels are crossed).
  let partial = 0;
  for (let i = 3; i < round.data.length; i += 4) if (round.data[i] > 0 && round.data[i] < 255) partial += 1;
  assert.ok(partial > 100 && partial < 192 * 4, `the rim is anti-aliased (${partial} partial pixels)`);
  assert.deepEqual(px(round, 96, 96).slice(0, 3), px(small, 96, 96).slice(0, 3), 'the mask changes alpha only');
});

test('icon: one 1024² PNG derives the iOS single-size set (RGB) and the Android launcher bitmaps at five densities, deterministically', () => {
  const {ios, android} = deriveIcons(SOURCE_PNG, {label: 'assets/icon.png', setName: 'AppIcon'});
  assert.deepEqual([...ios.keys()], ['Contents.json', 'AppIcon-1024.png']);
  assert.deepEqual(JSON.parse(ios.get('Contents.json')), {images: [{filename: 'AppIcon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024'}], info: {author: 'xcode', version: 1}});
  const big = decodePng(ios.get('AppIcon-1024.png'), 'ios');
  assert.deepEqual([big.width, big.height], [1024, 1024]);
  assert.equal(ios.get('AppIcon-1024.png')[25], 2, 'colour type 2: RGB, no alpha channel (App Store Connect refuses one)');
  assert.deepEqual([...android.keys()], ANDROID_DENSITIES.flatMap(([density]) => [`mipmap-${density}/ic_launcher.png`, `mipmap-${density}/ic_launcher_round.png`]));
  for (const [density, size] of ANDROID_DENSITIES) {
    const square = decodePng(android.get(`mipmap-${density}/ic_launcher.png`), density);
    const round = decodePng(android.get(`mipmap-${density}/ic_launcher_round.png`), density);
    assert.deepEqual([square.width, square.height, square.hasAlpha], [size, size, false]);
    assert.deepEqual([round.width, round.height, round.hasAlpha], [size, size, true]);
    assert.equal(round.data[3], 0, `${density}: the round icon's corner is transparent`);
  }
  // The same bytes again (what `shell --check` compares), and a different set name names its file.
  const again = deriveIcons(SOURCE_PNG, {label: 'assets/icon.png', setName: 'AppIcon'});
  assert.ok(again.ios.get('AppIcon-1024.png').equals(ios.get('AppIcon-1024.png')));
  assert.ok(again.android.get('mipmap-xxxhdpi/ic_launcher_round.png').equals(android.get('mipmap-xxxhdpi/ic_launcher_round.png')));
  assert.deepEqual([...deriveIcons(SOURCE_PNG, {setName: 'AppIconDev'}).ios.keys()], ['Contents.json', 'AppIconDev-1024.png']);
});

test('icon: the source must be 1024×1024 and opaque; an opaque RGBA source is flattened to RGB on iOS', () => {
  assert.throws(() => deriveIcons(encodePng(pattern(512)), {label: 'assets/icon.png'}), /astryx\.shell\.icon: assets\/icon\.png is 512×512; the app icon is one 1024×1024 PNG/);
  assert.throws(() => deriveIcons(encodePng(pattern(1024, {alpha: 254})), {label: 'assets/icon.png'}), /astryx\.shell\.icon: assets\/icon\.png has transparent pixels; App Store Connect refuses/);
  assert.throws(() => deriveIcons(Buffer.from('nope'), {label: 'assets/icon.png'}), /astryx\.shell\.icon: assets\/icon\.png: not a PNG file/);
  const fromRgba = deriveIcons(pngOf(SOURCE, 6)).ios.get('AppIcon-1024.png');
  assert.equal(fromRgba[25], 2);
  assert.ok(decodePng(fromRgba, 'x').data.every((value, index) => index % 4 !== 3 || value === 255));
});

test('icon: the example app\'s own 1024 icon derives (a real exported PNG)', {skip: !require('../../scripts/docApp.cjs').docAppRoot() && 'no example app in this checkout'}, () => {
  const file = path.join(require('../../scripts/docApp.cjs').docAppRoot() ?? '', 'shell/ios/AppIcon.appiconset/AppIcon-1024.png');
  const {ios, android} = deriveIcons(fs.readFileSync(file), {label: 'AppIcon-1024.png', setName: 'AppIcon'});
  assert.equal(decodePng(ios.get('AppIcon-1024.png'), 'app').width, 1024);
  assert.equal(decodePng(android.get('mipmap-mdpi/ic_launcher.png'), 'app').width, 48);
});
