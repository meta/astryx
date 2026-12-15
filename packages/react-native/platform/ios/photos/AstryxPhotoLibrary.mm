// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPhotoLibrary on iOS, React Native's Turbo Native Module for the photo library
// (src/specs/photos/NativeAstryxPhotoLibrary.ts; the Android twin is android/…/photos/AstryxPhotoLibraryModule.kt). The
// work lives in AstryxPhotoLibraryWork (AstryxPhotoLibraryWork.mm, behind the engine-neutral AstryxPhotoLibraryModule, no
// React Native type; its header comment describes the behaviour): this module holds one, converts each call's request
// into the seam's record, answers with the module's payload, and emits the work's events.
#import "AstryxPhotoLibrary.h"
#import "AstryxPhotoLibraryWork.h"

#import <AstryxPlatform/AstryxStorageNamespace.h>
#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTInvalidating.h>

static NSArray<NSString *> *AstryxStrings(const facebook::react::LazyVector<NSString *> &list)
{
  NSMutableArray<NSString *> *out = [NSMutableArray array];
  for (NSString *item : list) {
    if (item != nil) [out addObject:item];
  }
  return out;
}

static NSDictionary *AstryxPhotoAccessAnswerOf(AstryxPhotoLibrarySeamPhotoAccessResult *r)
{
  return @{@"status" : r.status, @"reason" : r.reason, @"message" : r.message, @"access" : r.access, @"canAsk" : @(r.canAsk)};
}

/** React Native's Turbo Native Module: converts each call to the seam's records, forwards it to AstryxPhotoLibraryWork and answers with the same payload. */
@implementation AstryxPhotoLibrary {
  AstryxPhotoLibraryWork *_work;
}

RCT_EXPORT_MODULE(AstryxPhotoLibrary)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (instancetype)init
{
  if (self = [super init]) {
    __weak AstryxPhotoLibrary *weakSelf = self;
    // The runtime's namespace is set on the module after it is created (AstryxStorageNamespace.h): read at each call.
    _work = [[AstryxPhotoLibraryWork alloc] initWithStorageNamespace:^NSString * {
      AstryxPhotoLibrary *strongSelf = weakSelf;
      return strongSelf != nil ? AstryxStorageNamespaceForModule(strongSelf) : @"";
    }];
    _work.eventSink = self;
  }
  return self;
}

- (void)invalidate
{
  [_work invalidate];
}

#pragma mark Events

- (void)onLibraryChange:(NSString *)reason
{
  [self emitOnLibraryChange:@{@"reason" : reason}];
}

- (void)onExportProgress:(NSString *)requestId idValue:(NSString *)idValue index:(double)index count:(double)count fraction:(double)fraction
{
  [self emitOnExportProgress:@{@"requestId" : requestId, @"id" : idValue, @"index" : @(index), @"count" : @(count), @"fraction" : @(fraction)}];
}

#pragma mark Calls

- (void)getAccess:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work getAccess:^(AstryxPhotoLibrarySeamPhotoAccessResult *r) { resolve(AstryxPhotoAccessAnswerOf(r)); } reject:^(NSString *code, NSString *message) { reject(code, message, nil); }];
}

- (void)requestAccess:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work requestAccess:^(AstryxPhotoLibrarySeamPhotoAccessResult *r) { resolve(AstryxPhotoAccessAnswerOf(r)); } reject:^(NSString *code, NSString *message) { reject(code, message, nil); }];
}

- (void)presentLimitedPicker:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work presentLimitedPicker:^(AstryxPhotoLibrarySeamPhotoAccessResult *r) { resolve(AstryxPhotoAccessAnswerOf(r)); } reject:^(NSString *code, NSString *message) { reject(code, message, nil); }];
}

- (void)listAssets:(JS::NativeAstryxPhotoLibrary::PhotoListRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxPhotoLibrarySeamPhotoListRequest *typed = [[AstryxPhotoLibrarySeamPhotoListRequest alloc] initWithCursor:request.cursor() ?: @"" pageSize:request.pageSize() mediaTypes:AstryxStrings(request.mediaTypes()) albumId:request.albumId()];
  [_work listAssets:typed
      resolve:^(AstryxPhotoLibrarySeamPhotoListResult *r) {
        NSMutableArray *assets = [NSMutableArray arrayWithCapacity:r.assets.count];
        for (AstryxPhotoLibrarySeamPhotoAssetRecord *a in r.assets) {
          [assets addObject:@{@"id" : a.idField, @"mediaType" : a.mediaType, @"width" : @(a.width), @"height" : @(a.height), @"creationDate" : @([a creationDate]), @"duration" : @(a.duration)}];
        }
        resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message, @"assets" : assets, @"nextCursor" : r.nextCursor});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)listAlbums:(JS::NativeAstryxPhotoLibrary::PhotoAlbumRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work listAlbums:[[AstryxPhotoLibrarySeamPhotoAlbumRequest alloc] initWithMediaTypes:AstryxStrings(request.mediaTypes())]
      resolve:^(AstryxPhotoLibrarySeamPhotoAlbumResult *r) {
        NSMutableArray *albums = [NSMutableArray arrayWithCapacity:r.albums.count];
        for (AstryxPhotoLibrarySeamPhotoAlbumRecord *a in r.albums) {
          [albums addObject:@{@"id" : a.idField, @"title" : a.title, @"kind" : a.kind, @"count" : @(a.count)}];
        }
        resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message, @"albums" : albums});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)getAssetInfo:(JS::NativeAstryxPhotoLibrary::PhotoAssetInfoRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work getAssetInfo:[[AstryxPhotoLibrarySeamPhotoAssetInfoRequest alloc] initWithIdField:request.id_() ?: @""]
      resolve:^(AstryxPhotoLibrarySeamPhotoAssetInfoResult *r) {
        resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message, @"id" : r.idField, @"name" : r.name, @"mimeType" : r.mimeType, @"size" : @(r.size)});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)exportAssets:(JS::NativeAstryxPhotoLibrary::PhotoExportRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  AstryxPhotoLibrarySeamPhotoExportRequest *typed = [[AstryxPhotoLibrarySeamPhotoExportRequest alloc] initWithRequestId:request.requestId() ?: @"" ids:AstryxStrings(request.ids()) format:request.format() ?: @"" maxPixels:request.maxPixels() quality:request.quality() allowNetwork:request.allowNetwork()];
  [_work exportAssets:typed
      resolve:^(AstryxPhotoLibrarySeamPhotoExportResult *r) {
        NSMutableArray *files = [NSMutableArray arrayWithCapacity:r.files.count];
        for (AstryxPhotoLibrarySeamPhotoExportedFile *f in r.files) {
          [files addObject:@{@"id" : f.idField, @"uri" : f.uri, @"name" : f.name, @"mimeType" : f.mimeType, @"mediaType" : f.mediaType, @"width" : @(f.width), @"height" : @(f.height), @"size" : @(f.size)}];
        }
        NSMutableArray *failures = [NSMutableArray arrayWithCapacity:r.failures.count];
        for (AstryxPhotoLibrarySeamPhotoExportFailure *f in r.failures) {
          [failures addObject:@{@"id" : f.idField, @"reason" : f.reason, @"message" : f.message}];
        }
        resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message, @"files" : files, @"failures" : failures});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)cancelExport:(JS::NativeAstryxPhotoLibrary::PhotoCancelExportRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work cancelExport:[[AstryxPhotoLibrarySeamPhotoCancelExportRequest alloc] initWithRequestId:request.requestId() ?: @""]
      resolve:^(AstryxPhotoLibrarySeamPhotoCancelExportResult *r) {
        resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

- (void)saveToLibrary:(JS::NativeAstryxPhotoLibrary::PhotoSaveRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_work saveToLibrary:[[AstryxPhotoLibrarySeamPhotoSaveRequest alloc] initWithUri:request.uri() ?: @"" mediaType:request.mediaType() ?: @""]
      resolve:^(AstryxPhotoLibrarySeamPhotoSaveResult *r) {
        resolve(@{@"status" : r.status, @"reason" : r.reason, @"message" : r.message, @"id" : r.idField, @"mediaType" : r.mediaType});
      }
      reject:^(NSString *code, NSString *message) {
        reject(code, message, nil);
      }];
}

#pragma mark Constants

- (facebook::react::ModuleConstants<JS::NativeAstryxPhotoLibrary::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxPhotoLibrary::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxPhotoLibrary::Constants>({.version = [_work constants].version});
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxPhotoLibrarySpecJSI>(params);
}

@end
