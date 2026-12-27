// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image view's placeholder decoders (the Android twin is android/…/images/AstryxImageHash.kt): a blurhash (base 83,
// a few DCT components of the picture's colours) and a thumbhash (bytes: a DCT of luminance, two colour channels and
// alpha, with the picture's aspect ratio), decoded to a small picture the view shows, scaled smoothly, until the real
// one fades in. Tested against platform/test-vectors/image-hash.json, which Android's tests read too.
#import "AstryxImageHash.h"

#include <cmath>
#include <vector>

static const char kBase83[] = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";

static bool AstryxDecode83(const char *text, NSInteger from, NSInteger to, int *out)
{
  int value = 0;
  for (NSInteger index = from; index < to; index++) {
    const char *found = strchr(kBase83, text[index]);
    if (found == NULL || text[index] == 0) return false;
    value = value * 83 + (int)(found - kBase83);
  }
  *out = value;
  return true;
}

static double AstryxToLinear(int value)
{
  double v = value / 255.0;
  return v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4);
}

static uint8_t AstryxToSRGB(double value)
{
  double v = fmin(fmax(value, 0), 1);
  return (uint8_t)(v <= 0.0031308 ? v * 12.92 * 255 + 0.5 : (1.055 * pow(v, 1 / 2.4) - 0.055) * 255 + 0.5);
}

static double AstryxSignPow(double value, double exponent)
{
  return copysign(pow(fabs(value), exponent), value);
}

NSData *_Nullable AstryxBlurhashDecode(NSString *hash, NSInteger width, NSInteger height)
{
  const char *text = hash.UTF8String;
  NSInteger length = (NSInteger)strlen(text ?: "");
  if (text == NULL || length < 6 || width <= 0 || height <= 0) return nil;
  int size = 0, quantisedMax = 0;
  if (!AstryxDecode83(text, 0, 1, &size) || !AstryxDecode83(text, 1, 2, &quantisedMax)) return nil;
  int ny = size / 9 + 1, nx = size % 9 + 1;
  if (length != 4 + 2 * nx * ny) return nil;
  double maxValue = (quantisedMax + 1) / 166.0;
  std::vector<double> colours((size_t)(nx * ny * 3));
  for (int index = 0; index < nx * ny; index++) {
    int value = 0;
    if (index == 0) {
      if (!AstryxDecode83(text, 2, 6, &value)) return nil;
      colours[0] = AstryxToLinear(value >> 16);
      colours[1] = AstryxToLinear((value >> 8) & 255);
      colours[2] = AstryxToLinear(value & 255);
    } else {
      if (!AstryxDecode83(text, 4 + index * 2, 6 + index * 2, &value)) return nil;
      int quantised[3] = {value / (19 * 19), (value / 19) % 19, value % 19};
      for (int c = 0; c < 3; c++) colours[(size_t)(index * 3 + c)] = AstryxSignPow((quantised[c] - 9) / 9.0, 2) * maxValue;
    }
  }
  std::vector<double> cosX((size_t)(nx * width)), cosY((size_t)(ny * height));
  for (int i = 0; i < nx; i++)
    for (NSInteger x = 0; x < width; x++) cosX[(size_t)(i * width + x)] = cos(M_PI * x * i / width);
  for (int j = 0; j < ny; j++)
    for (NSInteger y = 0; y < height; y++) cosY[(size_t)(j * height + y)] = cos(M_PI * y * j / height);
  NSMutableData *rgba = [NSMutableData dataWithLength:(NSUInteger)(width * height * 4)];
  uint8_t *pixels = (uint8_t *)rgba.mutableBytes;
  for (NSInteger y = 0; y < height; y++) {
    for (NSInteger x = 0; x < width; x++) {
      double r = 0, g = 0, b = 0;
      for (int j = 0; j < ny; j++) {
        for (int i = 0; i < nx; i++) {
          double basis = cosX[(size_t)(i * width + x)] * cosY[(size_t)(j * height + y)];
          const double *colour = &colours[(size_t)((i + j * nx) * 3)];
          r += colour[0] * basis;
          g += colour[1] * basis;
          b += colour[2] * basis;
        }
      }
      uint8_t *pixel = pixels + (y * width + x) * 4;
      pixel[0] = AstryxToSRGB(r);
      pixel[1] = AstryxToSRGB(g);
      pixel[2] = AstryxToSRGB(b);
      pixel[3] = 255;
    }
  }
  return rgba;
}

NSData *_Nullable AstryxThumbhashDecode(NSData *hash, NSInteger *_Nullable outWidth, NSInteger *_Nullable outHeight)
{
  const uint8_t *bytes = (const uint8_t *)hash.bytes;
  NSInteger count = (NSInteger)hash.length;
  if (count < 5) return nil;
  auto byte = [&](NSInteger index) -> int { return index < count ? bytes[index] : 0; };
  int header24 = byte(0) | (byte(1) << 8) | (byte(2) << 16);
  int header16 = byte(3) | (byte(4) << 8);
  double lDc = (header24 & 63) / 63.0, pDc = ((header24 >> 6) & 63) / 31.5 - 1, qDc = ((header24 >> 12) & 63) / 31.5 - 1;
  double lScale = ((header24 >> 18) & 31) / 31.0;
  bool hasAlpha = (header24 >> 23) != 0;
  double pScale = ((header16 >> 3) & 63) / 63.0, qScale = ((header16 >> 9) & 63) / 63.0;
  bool isLandscape = (header16 >> 15) != 0;
  int lx = std::max(3, isLandscape ? (hasAlpha ? 5 : 7) : header16 & 7);
  int ly = std::max(3, isLandscape ? header16 & 7 : (hasAlpha ? 5 : 7));
  double aDc = hasAlpha ? (byte(5) & 15) / 15.0 : 1, aScale = (byte(5) >> 4) / 15.0;
  NSInteger acStart = hasAlpha ? 6 : 5;
  NSInteger acIndex = 0;
  auto channel = [&](int nx, int ny, double scale) {
    std::vector<double> ac;
    for (int cy = 0; cy < ny; cy++)
      for (int cx = cy ? 0 : 1; cx * ny < nx * (ny - cy); cx++, acIndex++)
        ac.push_back((((byte(acStart + (acIndex >> 1)) >> ((acIndex & 1) << 2)) & 15) / 7.5 - 1) * scale);
    return ac;
  };
  std::vector<double> lAc = channel(lx, ly, lScale), pAc = channel(3, 3, pScale * 1.25), qAc = channel(3, 3, qScale * 1.25);
  std::vector<double> aAc = hasAlpha ? channel(5, 5, aScale) : std::vector<double>();
  if (acStart + ((acIndex + 1) >> 1) > count) return nil;
  int rawLx = isLandscape ? (hasAlpha ? 5 : 7) : (byte(3) & 7), rawLy = isLandscape ? (byte(3) & 7) : (hasAlpha ? 5 : 7);
  double ratio = rawLy == 0 ? 1 : (double)rawLx / rawLy;
  NSInteger width = std::max<NSInteger>(1, (NSInteger)floor((ratio > 1 ? 32 : 32 * ratio) + 0.5));
  NSInteger height = std::max<NSInteger>(1, (NSInteger)floor((ratio > 1 ? 32 / ratio : 32) + 0.5));
  std::vector<double> fx((size_t)std::max(lx, hasAlpha ? 5 : 3)), fy((size_t)std::max(ly, hasAlpha ? 5 : 3));
  NSMutableData *rgba = [NSMutableData dataWithLength:(NSUInteger)(width * height * 4)];
  uint8_t *pixels = (uint8_t *)rgba.mutableBytes;
  for (NSInteger y = 0; y < height; y++) {
    for (NSInteger x = 0; x < width; x++) {
      double l = lDc, p = pDc, q = qDc, a = aDc;
      for (size_t cx = 0; cx < fx.size(); cx++) fx[cx] = cos(M_PI / width * (x + 0.5) * cx);
      for (size_t cy = 0; cy < fy.size(); cy++) fy[cy] = cos(M_PI / height * (y + 0.5) * cy);
      size_t j = 0;
      for (int cy = 0; cy < ly; cy++)
        for (int cx = cy ? 0 : 1; cx * ly < lx * (ly - cy); cx++, j++) l += lAc[j] * fx[(size_t)cx] * fy[(size_t)cy] * 2;
      j = 0;
      for (int cy = 0; cy < 3; cy++) {
        for (int cx = cy ? 0 : 1; cx < 3 - cy; cx++, j++) {
          double f = fx[(size_t)cx] * fy[(size_t)cy] * 2;
          p += pAc[j] * f;
          q += qAc[j] * f;
        }
      }
      if (hasAlpha) {
        j = 0;
        for (int cy = 0; cy < 5; cy++)
          for (int cx = cy ? 0 : 1; cx < 5 - cy; cx++, j++) a += aAc[j] * fx[(size_t)cx] * fy[(size_t)cy] * 2;
      }
      double b = l - 2.0 / 3.0 * p, r = (3 * l - b + q) / 2, g = r - q;
      uint8_t *pixel = pixels + (y * width + x) * 4;
      pixel[0] = (uint8_t)fmax(0, 255 * fmin(1, r));
      pixel[1] = (uint8_t)fmax(0, 255 * fmin(1, g));
      pixel[2] = (uint8_t)fmax(0, 255 * fmin(1, b));
      pixel[3] = (uint8_t)fmax(0, 255 * fmin(1, a));
    }
  }
  if (outWidth != NULL) *outWidth = width;
  if (outHeight != NULL) *outHeight = height;
  return rgba;
}

CGImageRef _Nullable AstryxImageFromRGBA(NSData *rgba, NSInteger width, NSInteger height)
{
  if (width <= 0 || height <= 0 || (NSInteger)rgba.length < width * height * 4) return NULL;
  // Premultiply a copy (Core Graphics draws premultiplied RGBA).
  NSMutableData *premultiplied = [rgba mutableCopy];
  uint8_t *pixels = (uint8_t *)premultiplied.mutableBytes;
  for (NSInteger index = 0; index < width * height; index++) {
    uint8_t *pixel = pixels + index * 4;
    if (pixel[3] == 255) continue;
    for (int c = 0; c < 3; c++) pixel[c] = (uint8_t)((pixel[c] * pixel[3] + 127) / 255);
  }
  CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  CGDataProviderRef provider = CGDataProviderCreateWithCFData((__bridge CFDataRef)premultiplied);
  CGImageRef image = CGImageCreate((size_t)width, (size_t)height, 8, 32, (size_t)width * 4, space, (CGBitmapInfo)kCGImageAlphaPremultipliedLast, provider, NULL, true, kCGRenderingIntentDefault);
  CGDataProviderRelease(provider);
  CGColorSpaceRelease(space);
  return image;
}
