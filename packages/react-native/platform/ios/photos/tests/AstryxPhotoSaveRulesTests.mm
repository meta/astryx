// Copyright (c) Meta Platforms, Inc. and affiliates.

// Plain-program tests of the photo library's add-only save rules (ios/photos/AstryxPhotoSaveRules.mm: Foundation and
// UniformTypeIdentifiers only, so they run without a simulator or a photo library): the app's opt-in read from an
// Info.plist dictionary, the media type a file holds, what the add-only authorization lets the save do, and the reason a
// PhotoKit error answers. scripts/photos-test-native-ios.sh compiles and runs it; exits 0 when every check passes.
#import <Foundation/Foundation.h>

#import "../AstryxPhotoSaveRules.h"

static int failures = 0;
static int checks = 0;

static void Check(BOOL condition, NSString *what)
{
  checks++;
  if (!condition) {
    failures++;
    fprintf(stderr, "FAIL %s\n", what.UTF8String);
  }
}

static BOOL Same(NSString *_Nullable a, NSString *_Nullable b)
{
  return (a == nil && b == nil) || [a isEqualToString:b];
}

int main(void)
{
  @autoreleasepool {
    // The opt-in: a non-blank NSPhotoLibraryAddUsageDescription (the plugin writes it with photos.saveToLibrary).
    Check(!AstryxPhotoSaveDeclared(nil), @"no Info.plist: not declared");
    Check(!AstryxPhotoSaveDeclared(@{}), @"no key: not declared (the default)");
    Check(!AstryxPhotoSaveDeclared(@{@"NSPhotoLibraryUsageDescription" : @"Read"}), @"the read purpose string alone is not the add one");
    Check(!AstryxPhotoSaveDeclared(@{AstryxPhotoSaveUsageKey : @"  \n"}), @"a blank purpose string is not declared");
    Check(!AstryxPhotoSaveDeclared(@{AstryxPhotoSaveUsageKey : @YES}), @"a non-string value is not declared");
    Check(AstryxPhotoSaveDeclared(@{AstryxPhotoSaveUsageKey : @"Save your edits"}), @"the add purpose string declares it");

    // The media type: the caller's when given, else the file's own type.
    Check(Same(AstryxPhotoSaveMediaType(@"video", @"jpg"), @"video"), @"an explicit media type wins over the extension");
    Check(Same(AstryxPhotoSaveMediaType(@"image", nil), @"image"), @"an explicit media type needs no extension");
    for (NSString *ext in @[ @"jpg", @"JPEG", @"png", @"heic", @"heif", @"gif", @"tiff", @"webp" ]) {
      Check(Same(AstryxPhotoSaveMediaType(@"", ext), @"image"), [NSString stringWithFormat:@".%@ is an image", ext]);
    }
    for (NSString *ext in @[ @"mov", @"mp4", @"m4v", @"MOV" ]) {
      Check(Same(AstryxPhotoSaveMediaType(nil, ext), @"video"), [NSString stringWithFormat:@".%@ is a video", ext]);
    }
    for (NSString *ext in @[ @"pdf", @"txt", @"mp3", @"zip", @"" ]) {
      Check(AstryxPhotoSaveMediaType(@"", ext) == nil, [NSString stringWithFormat:@".%@ is neither (unsupported-type)", ext]);
    }
    Check(AstryxPhotoSaveMediaType(@"audio", @"bin") == nil, @"an unknown media type with an unknown extension is neither");

    // The add-only authorization.
    Check(AstryxPhotoSaveAccessStepFor(0) == AstryxPhotoSaveAccessStepAsk, @"not determined: ask");
    Check(AstryxPhotoSaveAccessStepFor(1) == AstryxPhotoSaveAccessStepRestricted, @"restricted: a device policy");
    Check(AstryxPhotoSaveAccessStepFor(2) == AstryxPhotoSaveAccessStepDenied, @"denied: denied");
    Check(AstryxPhotoSaveAccessStepFor(3) == AstryxPhotoSaveAccessStepWrite, @"authorized: write");
    Check(AstryxPhotoSaveAccessStepFor(4) == AstryxPhotoSaveAccessStepWrite, @"limited: write");
    Check(AstryxPhotoSaveAccessStepFor(99) == AstryxPhotoSaveAccessStepDenied, @"an unknown status: denied, never a write");

    // PhotoKit's errors.
    Check(Same(AstryxPhotoSaveReasonForError(nil), @"error"), @"no error: the common error");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:NSCocoaErrorDomain code:NSFileWriteOutOfSpaceError userInfo:nil]), @"no-space"), @"a full disk: no-space");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:@"PHPhotosErrorDomain" code:3305 userInfo:nil]), @"no-space"), @"PhotoKit's not-enough-space: no-space");
    NSError *posix = [NSError errorWithDomain:NSPOSIXErrorDomain code:ENOSPC userInfo:nil];
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:@"PHPhotosErrorDomain" code:-1 userInfo:@{NSUnderlyingErrorKey : posix}]), @"no-space"), @"an underlying ENOSPC: no-space");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:@"PHPhotosErrorDomain" code:3311 userInfo:nil]), @"denied"), @"user denied: denied");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:@"PHPhotosErrorDomain" code:3310 userInfo:nil]), @"denied"), @"restricted: denied");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:@"PHPhotosErrorDomain" code:3302 userInfo:nil]), @"unsupported-type"), @"an invalid resource: unsupported-type");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:NSCocoaErrorDomain code:NSFileReadNoSuchFileError userInfo:nil]), @"not-found"), @"a missing file: not-found");
    Check(Same(AstryxPhotoSaveReasonForError([NSError errorWithDomain:@"PHPhotosErrorDomain" code:-1 userInfo:nil]), @"error"), @"an unknown PhotoKit error: the common error");
  }
  if (failures > 0) {
    fprintf(stderr, "photo save rules: %d of %d checks failed\n", failures, checks);
    return 1;
  }
  printf("photo save rules: %d checks passed\n", checks);
  return 0;
}
