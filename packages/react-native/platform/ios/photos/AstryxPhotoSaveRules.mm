// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. See AstryxPhotoSaveRules.h.
#import "AstryxPhotoSaveRules.h"

#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

NSString *const AstryxPhotoSaveUsageKey = @"NSPhotoLibraryAddUsageDescription";

// PhotoKit's error domain and the codes the save maps (PHPhotosError, iOS 15+), by value so this file needs no PhotoKit.
static NSString *const kPhotosErrorDomain = @"PHPhotosErrorDomain";
static const NSInteger kPhotosErrorInvalidResource = 3302;
static const NSInteger kPhotosErrorAccessRestricted = 3310;
static const NSInteger kPhotosErrorAccessUserDenied = 3311;
static const NSInteger kPhotosErrorNotEnoughSpace = 3305;

BOOL AstryxPhotoSaveDeclared(NSDictionary<NSString *, id> *_Nullable info)
{
  id text = info[AstryxPhotoSaveUsageKey];
  return [text isKindOfClass:NSString.class] && [[(NSString *)text stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet] length] > 0;
}

NSString *_Nullable AstryxPhotoSaveMediaType(NSString *_Nullable requested, NSString *_Nullable pathExtension)
{
  if ([requested isEqualToString:@"image"] || [requested isEqualToString:@"video"]) return requested;
  if (pathExtension.length == 0) return nil;
  UTType *type = [UTType typeWithFilenameExtension:pathExtension];
  if (type == nil) return nil;
  if ([type conformsToType:UTTypeImage]) return @"image";
  if ([type conformsToType:UTTypeMovie]) return @"video";
  return nil;
}

AstryxPhotoSaveAccessStep AstryxPhotoSaveAccessStepFor(NSInteger status)
{
  switch (status) {
    case 0:
      return AstryxPhotoSaveAccessStepAsk;
    case 1:
      return AstryxPhotoSaveAccessStepRestricted;
    case 3:
    case 4:
      return AstryxPhotoSaveAccessStepWrite;
    default:
      return AstryxPhotoSaveAccessStepDenied;
  }
}

NSString *AstryxPhotoSaveReasonForError(NSError *_Nullable error)
{
  for (NSError *e = error; e != nil; e = e.userInfo[NSUnderlyingErrorKey]) {
    if ([e.domain isEqualToString:NSCocoaErrorDomain] && e.code == NSFileWriteOutOfSpaceError) return @"no-space";
    if ([e.domain isEqualToString:NSPOSIXErrorDomain] && e.code == ENOSPC) return @"no-space";
    if ([e.domain isEqualToString:kPhotosErrorDomain] && e.code == kPhotosErrorNotEnoughSpace) return @"no-space";
  }
  for (NSError *e = error; e != nil; e = e.userInfo[NSUnderlyingErrorKey]) {
    if ([e.domain isEqualToString:kPhotosErrorDomain] && (e.code == kPhotosErrorAccessUserDenied || e.code == kPhotosErrorAccessRestricted)) return @"denied";
    if ([e.domain isEqualToString:kPhotosErrorDomain] && e.code == kPhotosErrorInvalidResource) return @"unsupported-type";
    if ([e.domain isEqualToString:NSCocoaErrorDomain] && (e.code == NSFileReadNoSuchFileError || e.code == NSFileNoSuchFileError || e.code == NSFileReadNoPermissionError)) return @"not-found";
  }
  return @"error";
}
