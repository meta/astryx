// Copyright (c) Meta Platforms, Inc. and affiliates.

// The image view's placeholder decoders (blurhash, thumbhash). See AstryxImageHash.mm.
#import <CoreGraphics/CoreGraphics.h>
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** A blurhash decoded at `width` × `height` as RGBA bytes (alpha 255); nil for a malformed hash. Pure. */
FOUNDATION_EXPORT NSData *_Nullable AstryxBlurhashDecode(NSString *hash, NSInteger width, NSInteger height);

/** A thumbhash's bytes decoded at their own size (at most 32 on the longer side) as RGBA bytes; nil when malformed. Pure. */
FOUNDATION_EXPORT NSData *_Nullable AstryxThumbhashDecode(NSData *hash, NSInteger *_Nullable width, NSInteger *_Nullable height);

/** A CGImage over RGBA bytes (premultiplied for drawing), or NULL. The caller releases it. */
FOUNDATION_EXPORT CGImageRef _Nullable AstryxImageFromRGBA(NSData *rgba, NSInteger width, NSInteger height) CF_RETURNS_RETAINED;

NS_ASSUME_NONNULL_END
