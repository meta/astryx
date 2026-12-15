// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxPermissions (iOS): a permission's state and the system prompt, so no view asks by being mounted (the API
// review's D13; the spec is src/specs/NativeAstryxPermissions.ts).
//
// `camera`: AVCaptureDevice's video authorization. notDetermined → `undetermined`; authorized → `granted`; denied or
// restricted → `blocked` (only Settings changes it; iOS has no "ask again" state, so `denied` never occurs here).
// `hasHardware`: a video capture device exists (false on the Simulator). `request` shows the system prompt only for
// `undetermined` (the app's NSCameraUsageDescription is its text) and resolves the state the person chose; otherwise it
// resolves the current state without a prompt. One prompt at a time (`busy`). Nothing runs at module creation.
//
// An app that never declared NSCameraUsageDescription (a core-only app: the config plugin writes it only when `camera`
// is opted in) is answered `not-declared` by `get` and `request`, never prompted: the system terminates an app that
// asks without the string. The same rule as the file picker's camera source.
//
// `microphone` (named feature `AstryxPermissions.microphone`): AVCaptureDevice's audio authorization, with the same
// states; `hasHardware`: an audio capture device exists. Declared by NSMicrophoneUsageDescription (the config plugin
// writes it for the camera capability's `camera.videoAudio`, and when the `microphone` capability is opted in); without it `not-declared`, never a prompt. A hosted
// project's runtime is answered `not-allowed`: the microphone is the app's (no consent point, as the audio recorder).
//
// A hosted project's runtime asks the project boundary first (core's AstryxPlatformRegistry capabilityPolicy, which
// W2b's project host package sets: a decision per capability and namespace, and the consent sheet naming the project's
// origin); a refusal resolves `not-allowed`. The app's own runtime passes straight through, and so does every runtime
// in an app without a policy (the registry's rule: nil allows everything).
#import "AstryxPermissions.h"
#import "AstryxCapabilityGate.h"
#import "AstryxStorageNamespace.h"

#import <AVFoundation/AVFoundation.h>

static const double kModuleVersion = 1;

NSString *const AstryxPermissionNotDeclared = @"not-declared";

BOOL AstryxCameraUsageDeclared(NSDictionary *_Nullable info)
{
  id purpose = info[@"NSCameraUsageDescription"];
  return [purpose isKindOfClass:NSString.class] && [[purpose stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet] length] > 0;
}

static AstryxPermissionsSeamPermissionResult *AstryxCameraNotDeclared(void)
{
  return [[AstryxPermissionsSeamPermissionResult alloc] initWithStatus:@"error"
                                                                 state:@""
                                                           hasHardware:[AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeVideo] != nil
                                                                reason:AstryxPermissionNotDeclared
                                                               message:@"NSCameraUsageDescription is not declared; opt the camera capability in"];
}

BOOL AstryxMicrophoneUsageDeclared(NSDictionary *_Nullable info)
{
  id purpose = info[@"NSMicrophoneUsageDescription"];
  return [purpose isKindOfClass:NSString.class] && [[purpose stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet] length] > 0;
}

static BOOL AstryxHasMicrophone(void)
{
  return [AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeAudio] != nil;
}

static NSString *AstryxCameraState(AVAuthorizationStatus status)
{
  switch (status) {
    case AVAuthorizationStatusAuthorized: return @"granted";
    case AVAuthorizationStatusNotDetermined: return @"undetermined";
    case AVAuthorizationStatusDenied:
    case AVAuthorizationStatusRestricted:
    default: return @"blocked";
  }
}

static BOOL AstryxHasCamera(void)
{
  return [AVCaptureDevice defaultDeviceWithMediaType:AVMediaTypeVideo] != nil;
}

static AstryxPermissionsSeamPermissionResult *AstryxPermissionOk(NSString *state, BOOL hasHardware)
{
  return [[AstryxPermissionsSeamPermissionResult alloc] initWithStatus:@"ok" state:state hasHardware:hasHardware reason:@"" message:@""];
}

static AstryxPermissionsSeamPermissionResult *AstryxPermissionError(NSString *reason, NSString *message)
{
  return [[AstryxPermissionsSeamPermissionResult alloc] initWithStatus:@"error" state:@"" hasHardware:NO reason:reason message:message];
}

typedef void (^AstryxPermissionResolve)(AstryxPermissionsSeamPermissionResult *value);

@implementation AstryxPermissionsService {
  NSString * (^_namespaceProvider)(void);
  BOOL _prompting;
}

- (instancetype)initWithNamespaceProvider:(NSString * (^)(void))namespaceProvider
{
  if ((self = [super init])) {
    _namespaceProvider = [namespaceProvider copy];
  }
  return self;
}

/** Runs `work` once the project boundary allows the camera for this runtime; otherwise resolves `not-allowed`. */
- (void)whenCameraAllowed:(AstryxPermissionResolve)resolve work:(void (^)(void))work
{
  // W2b: through core's gate (AstryxCapabilityGate) — the decision, the consent sheet, and the host's denial event.
  NSString *ns = _namespaceProvider();
  if (AstryxCapabilityAllowedWithoutAsking(AstryxCapabilityCamera, ns)) {
    work();
    return;
  }
  BOOL hasHardware = AstryxHasCamera();
  AstryxCapabilityRequest(AstryxCapabilityCamera, ns, ^(BOOL allowed) {
    if (allowed) {
      work();
      return;
    }
    resolve([[AstryxPermissionsSeamPermissionResult alloc] initWithStatus:@"error" state:@"" hasHardware:hasHardware reason:AstryxCapabilityNotAllowed message:@"This project may not use the camera"]);
  });
}

/**
 * The microphone's answer, or nil when `work` may go on: a hosted project's runtime is `not-allowed`, an app that does
 * not declare the microphone is `not-declared`.
 */
- (nullable AstryxPermissionsSeamPermissionResult *)microphoneRefusal
{
  if (![_namespaceProvider() isEqualToString:@"app"]) {
    return [[AstryxPermissionsSeamPermissionResult alloc] initWithStatus:@"error" state:@"" hasHardware:AstryxHasMicrophone() reason:AstryxCapabilityNotAllowed message:@"A hosted project may not use the microphone"];
  }
  if (!AstryxMicrophoneUsageDeclared(NSBundle.mainBundle.infoDictionary)) {
    return [[AstryxPermissionsSeamPermissionResult alloc] initWithStatus:@"error" state:@"" hasHardware:AstryxHasMicrophone() reason:AstryxPermissionNotDeclared message:@"NSMicrophoneUsageDescription is not declared; set camera.videoAudio (the camera capability's option) or opt the microphone capability in"];
  }
  return nil;
}

- (void)get:(AstryxPermissionsSeamPermissionRequest *)request resolve:(AstryxPermissionResolve)resolve reject:(AstryxSeamReject)reject
{
  if ([request.name isEqualToString:@"microphone"]) {
    AstryxPermissionsSeamPermissionResult *refusal = [self microphoneRefusal];
    resolve(refusal ?: AstryxPermissionOk(AstryxCameraState([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeAudio]), AstryxHasMicrophone()));
    return;
  }
  if (![request.name isEqualToString:@"camera"]) {
    resolve(AstryxPermissionError(@"unknown-permission", @"Known permissions: camera, microphone"));
    return;
  }
  if (!AstryxCameraUsageDeclared(NSBundle.mainBundle.infoDictionary)) {
    resolve(AstryxCameraNotDeclared());
    return;
  }
  [self whenCameraAllowed:resolve
                    work:^{
                      resolve(AstryxPermissionOk(AstryxCameraState([AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo]), AstryxHasCamera()));
                    }];
}

- (void)request:(AstryxPermissionsSeamPermissionRequest *)request resolve:(AstryxPermissionResolve)resolve reject:(AstryxSeamReject)reject
{
  if ([request.name isEqualToString:@"microphone"]) {
    AstryxPermissionsSeamPermissionResult *refusal = [self microphoneRefusal];
    if (refusal != nil) {
      resolve(refusal);
      return;
    }
    [self promptMediaType:AVMediaTypeAudio hasHardware:AstryxHasMicrophone() resolve:resolve];
    return;
  }
  if (![request.name isEqualToString:@"camera"]) {
    resolve(AstryxPermissionError(@"unknown-permission", @"Known permissions: camera, microphone"));
    return;
  }
  // Before the boundary's consent sheet too: there is nothing to consent to in a build that cannot ask.
  if (!AstryxCameraUsageDeclared(NSBundle.mainBundle.infoDictionary)) {
    resolve(AstryxCameraNotDeclared());
    return;
  }
  [self whenCameraAllowed:resolve work:^{
    [self promptCamera:resolve];
  }];
}

- (void)promptCamera:(AstryxPermissionResolve)resolve
{
  // Belt and braces (the callers checked): never reach the system prompt without the usage string.
  if (!AstryxCameraUsageDeclared(NSBundle.mainBundle.infoDictionary)) {
    resolve(AstryxCameraNotDeclared());
    return;
  }
  [self promptMediaType:AVMediaTypeVideo hasHardware:AstryxHasCamera() resolve:resolve];
}

/** The system prompt for `mediaType` when it was never asked (one at a time), else the current state; callers checked the usage string. */
- (void)promptMediaType:(AVMediaType)mediaType hasHardware:(BOOL)hasHardware resolve:(AstryxPermissionResolve)resolve
{
  AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:mediaType];
  if (status != AVAuthorizationStatusNotDetermined) {
    resolve(AstryxPermissionOk(AstryxCameraState(status), hasHardware));
    return;
  }
  @synchronized(self) {
    if (_prompting) {
      resolve(AstryxPermissionError(@"busy", @"A permission prompt is already showing"));
      return;
    }
    _prompting = YES;
  }
  __weak __typeof(self) weakSelf = self;
  [AVCaptureDevice requestAccessForMediaType:mediaType
                           completionHandler:^(BOOL granted) {
                             __typeof(self) strongSelf = weakSelf;
                             if (strongSelf != nil) {
                               @synchronized(strongSelf) {
                                 strongSelf->_prompting = NO;
                               }
                             }
                             resolve(AstryxPermissionOk(granted ? @"granted" : @"blocked", hasHardware));
                           }];
}

- (AstryxPermissionsSeamConstants *)constants
{
  return [[AstryxPermissionsSeamConstants alloc] initWithVersion:kModuleVersion];
}

@end
