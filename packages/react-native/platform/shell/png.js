// Copyright (c) Meta Platforms, Inc. and affiliates.

// A small PNG reader, writer and resampler for the shell generator's icon derivation (icon.js): one 1024×1024 PNG in, the
// launcher sizes out. No third-party code — Node's zlib does the compression and the CRC. Reads non-interlaced 8-bit
// PNGs of every colour type (greyscale, RGB, palette with or without tRNS, greyscale+alpha, RGBA) into RGBA pixels;
// anything else (16-bit, interlaced) fails naming what to export instead. Writes RGBA or RGB, filter None on every row,
// zlib level 9: the same pixels give the same bytes on any machine, which is what `shell --check` compares. The
// resampler is an area average (a box filter with fractional edges), the right filter for the large downscales an icon
// needs (1024 → 48…192), in premultiplied alpha so transparent pixels do not bleed their colour.
'use strict';

const zlib = require('zlib');

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4};

class PngError extends Error {}

const crc32 = typeof zlib.crc32 === 'function' ? data => zlib.crc32(data) >>> 0 : (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return data => {
    let c = 0xffffffff;
    for (const byte of data) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

/** `{width, height, data: Uint8Array (RGBA, row-major), hasAlpha}` for a PNG's bytes; `label` names the file in errors. */
function decodePng(buffer, label = 'png') {
  const fail = message => {
    throw new PngError(`${label}: ${message}`);
  };
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(SIGNATURE)) fail('not a PNG file');
  let offset = 8;
  let header = null;
  let palette = null;
  let transparency = null;
  const idat = [];
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('latin1', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (data.length !== length) fail(`chunk ${type} is cut short`);
    if (type === 'IHDR') {
      header = {width: data.readUInt32BE(0), height: data.readUInt32BE(4), bitDepth: data[8], colorType: data[9], interlace: data[12]};
    } else if (type === 'PLTE') palette = data;
    else if (type === 'tRNS') transparency = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  if (!header) fail('no IHDR chunk');
  const {width, height, bitDepth, colorType, interlace} = header;
  if (!(colorType in CHANNELS)) fail(`colour type ${colorType} is not a PNG colour type`);
  if (bitDepth !== 8) fail(`${bitDepth}-bit samples: export the icon as an 8-bit PNG`);
  if (interlace !== 0) fail('interlaced (Adam7): export the icon without interlacing');
  if (colorType === 3 && !palette) fail('a palette image without a PLTE chunk');
  if (!idat.length) fail('no image data');
  const channels = CHANNELS[colorType];
  const stride = width * channels;
  let raw;
  try {
    raw = zlib.inflateSync(Buffer.concat(idat));
  } catch (error) {
    fail(`image data does not inflate (${error.message})`);
  }
  if (raw.length !== (stride + 1) * height) fail(`image data is ${raw.length} bytes, not ${(stride + 1) * height}`);
  // Unfilter in place into `pixels` (channels per pixel as stored), then expand to RGBA.
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = pixels.subarray(y * stride, (y + 1) * stride);
    const prior = y ? pixels.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i += 1) {
      const a = i >= channels ? out[i - channels] : 0;
      const b = prior ? prior[i] : 0;
      const c = prior && i >= channels ? prior[i - channels] : 0;
      let value = row[i];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (filter !== 0) fail(`row ${y} uses filter ${filter}, which PNG does not define`);
      out[i] = value & 0xff;
    }
  }
  const data = new Uint8Array(width * height * 4);
  let hasAlpha = false;
  for (let p = 0; p < width * height; p += 1) {
    const s = p * channels;
    const d = p * 4;
    let r;
    let g;
    let b;
    let a = 255;
    if (colorType === 0 || colorType === 4) {
      r = g = b = pixels[s];
      if (colorType === 4) a = pixels[s + 1];
      else if (transparency && transparency.length >= 2 && pixels[s] === transparency.readUInt16BE(0)) a = 0;
    } else if (colorType === 3) {
      const index = pixels[s];
      if (index * 3 + 2 >= palette.length) fail(`palette index ${index} is outside the palette`);
      r = palette[index * 3];
      g = palette[index * 3 + 1];
      b = palette[index * 3 + 2];
      if (transparency && index < transparency.length) a = transparency[index];
    } else {
      r = pixels[s];
      g = pixels[s + 1];
      b = pixels[s + 2];
      if (colorType === 6) a = pixels[s + 3];
      else if (transparency && transparency.length >= 6 && r === transparency.readUInt16BE(0) && g === transparency.readUInt16BE(2) && b === transparency.readUInt16BE(4)) a = 0;
    }
    if (a !== 255) hasAlpha = true;
    data[d] = r;
    data[d + 1] = g;
    data[d + 2] = b;
    data[d + 3] = a;
  }
  return {width, height, data, hasAlpha};
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typed = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typed), 0);
  return Buffer.concat([length, typed, crc]);
}

/**
 * A PNG's bytes for RGBA pixels: colour type 6 (RGBA), or 2 (RGB, the alpha dropped — the caller checked it is opaque)
 * with `{alpha: false}`. Filter None on every row, zlib level 9: deterministic.
 */
function encodePng({width, height, data}, {alpha = true} = {}) {
  const channels = alpha ? 4 : 3;
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    for (let x = 0; x < width; x += 1) {
      const s = (y * width + x) * 4;
      const d = y * (stride + 1) + 1 + x * channels;
      raw[d] = data[s];
      raw[d + 1] = data[s + 1];
      raw[d + 2] = data[s + 2];
      if (alpha) raw[d + 3] = data[s + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = alpha ? 6 : 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}

/** The weights of source pixels for each destination pixel of an area average from `from` to `to` pixels: `[{start, weights}]`. */
function boxWeights(from, to) {
  const scale = from / to;
  const out = [];
  for (let i = 0; i < to; i += 1) {
    const lo = i * scale;
    const hi = (i + 1) * scale;
    const start = Math.floor(lo);
    const end = Math.min(Math.ceil(hi), from);
    const weights = [];
    for (let s = start; s < end; s += 1) weights.push(Math.min(hi, s + 1) - Math.max(lo, s));
    out.push({start, weights});
  }
  return out;
}

/** The image resampled to `size`×`size` by area averaging in premultiplied alpha (a downscale; an upscale averages too, bluntly). */
function resample(image, size) {
  const {width, height, data} = image;
  if (width === size && height === size) return {width, height, data: new Uint8Array(data), hasAlpha: image.hasAlpha};
  // Premultiply into floats.
  const pre = new Float64Array(width * height * 4);
  for (let p = 0; p < width * height; p += 1) {
    const a = data[p * 4 + 3] / 255;
    pre[p * 4] = data[p * 4] * a;
    pre[p * 4 + 1] = data[p * 4 + 1] * a;
    pre[p * 4 + 2] = data[p * 4 + 2] * a;
    pre[p * 4 + 3] = a;
  }
  // Horizontal pass: width → size, height kept.
  const xw = boxWeights(width, size);
  const mid = new Float64Array(size * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const {start, weights} = xw[x];
      let total = 0;
      const acc = [0, 0, 0, 0];
      for (let k = 0; k < weights.length; k += 1) {
        const w = weights[k];
        const s = (y * width + start + k) * 4;
        acc[0] += pre[s] * w;
        acc[1] += pre[s + 1] * w;
        acc[2] += pre[s + 2] * w;
        acc[3] += pre[s + 3] * w;
        total += w;
      }
      const d = (y * size + x) * 4;
      for (let c = 0; c < 4; c += 1) mid[d + c] = acc[c] / total;
    }
  }
  // Vertical pass: height → size.
  const yw = boxWeights(height, size);
  const out = new Uint8Array(size * size * 4);
  let hasAlpha = false;
  for (let x = 0; x < size; x += 1) {
    for (let y = 0; y < size; y += 1) {
      const {start, weights} = yw[y];
      let total = 0;
      const acc = [0, 0, 0, 0];
      for (let k = 0; k < weights.length; k += 1) {
        const w = weights[k];
        const s = ((start + k) * size + x) * 4;
        acc[0] += mid[s] * w;
        acc[1] += mid[s + 1] * w;
        acc[2] += mid[s + 2] * w;
        acc[3] += mid[s + 3] * w;
        total += w;
      }
      const a = acc[3] / total;
      const d = (y * size + x) * 4;
      if (a > 0) {
        out[d] = Math.round(Math.min(255, acc[0] / total / a));
        out[d + 1] = Math.round(Math.min(255, acc[1] / total / a));
        out[d + 2] = Math.round(Math.min(255, acc[2] / total / a));
      }
      out[d + 3] = Math.round(a * 255);
      if (out[d + 3] !== 255) hasAlpha = true;
    }
  }
  return {width: size, height: size, data: out, hasAlpha};
}

/** The image with a circular mask (the inscribed circle) applied to its alpha, edges anti-aliased by 4×4 supersampling. */
function circleMasked(image) {
  const {width, height, data} = image;
  const out = new Uint8Array(data);
  const cx = width / 2;
  const cy = height / 2;
  const r2 = (Math.min(width, height) / 2) ** 2;
  const steps = 4;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let inside = 0;
      for (let sy = 0; sy < steps; sy += 1) {
        for (let sx = 0; sx < steps; sx += 1) {
          const px = x + (sx + 0.5) / steps - cx;
          const py = y + (sy + 0.5) / steps - cy;
          if (px * px + py * py <= r2) inside += 1;
        }
      }
      const d = (y * width + x) * 4;
      out[d + 3] = Math.round((data[d + 3] * inside) / (steps * steps));
    }
  }
  return {width, height, data: out, hasAlpha: true};
}

module.exports = {decodePng, encodePng, resample, circleMasked, PngError};
