// Copyright (c) Meta Platforms, Inc. and affiliates.

// A generated shell's configuration (app/AstryxShellConfiguration.h): the launch-module choice (the default, a listed
// argument, an unlisted one, no list), the bundle root and the Metro host, from plain dictionaries; and the scene
// delegate's override points answer without a scene.
#import <XCTest/XCTest.h>

#import "AstryxPlatformRegistry.h"
#import "AstryxSceneDelegate.h"
#import "AstryxShellConfiguration.h"
#import "AstryxStatusBarForwarding.h"
#import "AstryxTestProbes.h"

@interface AstryxShellConfigurationTests : XCTestCase
@end

@implementation AstryxShellConfigurationTests

- (void)testLaunchModuleIsTheDefaultWithoutAnArgument
{
  NSDictionary *info = @{AstryxLaunchModuleKey : @"ArtifactsLive", AstryxLaunchModulesKey : @[ @"ArtifactsLiveMock" ]};
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{}), @"ArtifactsLive");
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, nil), @"ArtifactsLive");
}

- (void)testAListedArgumentPicksThatModule
{
  NSDictionary *info = @{AstryxLaunchModuleKey : @"ArtifactsLive", AstryxLaunchModulesKey : @[ @"ArtifactsLiveMock", @"ArtifactsUnmountBench" ]};
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{AstryxLaunchModuleArgument : @"ArtifactsUnmountBench"}), @"ArtifactsUnmountBench");
}

- (void)testAnUnlistedArgumentIsIgnored
{
  NSDictionary *info = @{AstryxLaunchModuleKey : @"ArtifactsLive", AstryxLaunchModulesKey : @[ @"ArtifactsLiveMock" ]};
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{AstryxLaunchModuleArgument : @"Evil"}), @"ArtifactsLive");
}

- (void)testWithoutAListEveryArgumentIsIgnored
{
  // A shipped shell: the generator writes no AstryxLaunchModules, so a launch argument never changes the module.
  NSDictionary *info = @{AstryxLaunchModuleKey : @"ArtifactsLive"};
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{AstryxLaunchModuleArgument : @"ArtifactsLive"}), @"ArtifactsLive");
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{AstryxLaunchModuleArgument : @"ArtifactsLiveMock"}), @"ArtifactsLive");
  XCTAssertEqualObjects(AstryxLaunchModuleName(@{AstryxLaunchModuleKey : @"App", AstryxLaunchModulesKey : @"not-a-list"}, @{AstryxLaunchModuleArgument : @"App"}), @"App");
}

- (void)testAnAliasArgumentCountsOnlyWhenTheShellListsIt
{
  NSDictionary *info = @{AstryxLaunchModuleKey : @"ArtifactsLive", AstryxLaunchModulesKey : @[ @"ArtifactsLiveMock" ], AstryxLaunchModuleArgumentsKey : @[ @"AstryxLaunchModule", @"ArtifactsModule" ]};
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{@"ArtifactsModule" : @"ArtifactsLiveMock"}), @"ArtifactsLiveMock");
  XCTAssertEqualObjects(AstryxLaunchModuleRequested(info, @{@"ArtifactsModule" : @"Evil"}), @"Evil");
  XCTAssertEqualObjects(AstryxLaunchModuleName(info, @{@"ArtifactsModule" : @"Evil"}), @"ArtifactsLive");
  // The platform's own name wins when both are given; without the aliases key an alias is ignored.
  XCTAssertEqualObjects(AstryxLaunchModuleRequested(info, @{@"AstryxLaunchModule" : @"A", @"ArtifactsModule" : @"B"}), @"A");
  NSDictionary *plain = @{AstryxLaunchModuleKey : @"ArtifactsLive", AstryxLaunchModulesKey : @[ @"ArtifactsLiveMock" ]};
  XCTAssertNil(AstryxLaunchModuleRequested(plain, @{@"ArtifactsModule" : @"ArtifactsLiveMock"}));
  XCTAssertEqualObjects(AstryxLaunchModuleName(plain, @{@"ArtifactsModule" : @"ArtifactsLiveMock"}), @"ArtifactsLive");
}

- (void)testNoModuleKeyIsNil
{
  XCTAssertNil(AstryxLaunchModuleName(@{}, @{AstryxLaunchModuleArgument : @"X"}));
  XCTAssertNil(AstryxLaunchModuleName(@{AstryxLaunchModuleKey : @""}, nil));
}

- (void)testLaunchArgumentsAreTheProcessArgumentsAsPairs
{
  NSDictionary *pairs = AstryxLaunchArguments(@[ @"/path/App", @"-AstryxLaunchModule", @"ArtifactsLiveMock", @"-Flag", @"-Other", @"x", @"-Dangling" ]);
  XCTAssertEqualObjects(pairs, (@{@"AstryxLaunchModule" : @"ArtifactsLiveMock", @"Other" : @"x"}));
  XCTAssertEqualObjects(AstryxLaunchArguments(@[ @"/path/App" ]), @{});
  XCTAssertEqualObjects(AstryxLaunchArguments(@[]), @{});
}

- (void)testBundleRootDefaultsToIndex
{
  XCTAssertEqualObjects(AstryxBundleRoot(@{}), @"index");
  XCTAssertEqualObjects(AstryxBundleRoot(@{AstryxBundleRootKey : @""}), @"index");
  XCTAssertEqualObjects(AstryxBundleRoot(@{AstryxBundleRootKey : @"index.app"}), @"index.app");
}

- (void)testMetroHostUsesTheBuildPortOr8081
{
  XCTAssertEqualObjects(AstryxMetroHost(@{AstryxMetroPortKey : @"8090"}), @"localhost:8090");
  XCTAssertEqualObjects(AstryxMetroHost(@{}), @"localhost:8081");
  XCTAssertEqualObjects(AstryxMetroHost(@{AstryxMetroPortKey : @""}), @"localhost:8081");
  // An unsubstituted build setting (a project without RCT_METRO_PORT) is not a port.
  XCTAssertEqualObjects(AstryxMetroHost(@{AstryxMetroPortKey : @"$(RCT_METRO_PORT)"}), @"localhost:8081");
}

- (void)testForcedNamespaceOnlyRestricts
{
  AstryxPlatformRegistry *registry = AstryxPlatformRegistry.shared;
  AstryxNamespaceForView before = registry.namespaceForView;
  NSString *forcedBefore = registry.forcedNamespaceForAppViews;
  UIView *appView = [UIView new];
  UIView *projectView = [UIView new];
  registry.namespaceForView = ^NSString *_Nullable(UIView *view) {
    return view == projectView ? @"preview-theirs" : nil;
  };
  registry.forcedNamespaceForAppViews = nil;
  XCTAssertNil(registry.namespaceForView(appView));
  registry.forcedNamespaceForAppViews = @"preview-forced";
  XCTAssertEqualObjects(registry.namespaceForView(appView), @"preview-forced");
  XCTAssertEqualObjects(registry.namespaceForView(projectView), @"preview-theirs", @"the resolver's own answer wins");
  registry.namespaceForView = nil;
  XCTAssertEqualObjects(registry.namespaceForView(appView), @"preview-forced", @"without a resolver every view is forced");
  registry.forcedNamespaceForAppViews = forcedBefore;
  registry.namespaceForView = before;
}

- (void)testTestProbesInstallIsInertWithoutArgumentsAndRefusesANonProjectNamespace
{
  NSString *forcedBefore = AstryxPlatformRegistry.shared.forcedNamespaceForAppViews;
  AstryxTestProbesInstall(@{});
  XCTAssertEqualObjects(AstryxPlatformRegistry.shared.forcedNamespaceForAppViews, forcedBefore);
  // `app` or a bare word would widen; installed state is once per process, so the refusal is checked on the pure rule.
  XCTAssertTrue([AstryxTestProbesDirectory().path hasSuffix:@"/AstryxFiles/app"]);
  XCTAssertEqual(AstryxTestProbesRequestIn([@"{\"request\": 3}" dataUsingEncoding:NSUTF8StringEncoding]), 3);
  XCTAssertTrue(isnan(AstryxTestProbesRequestIn([@"{\"request\": \"x\"}" dataUsingEncoding:NSUTF8StringEncoding])));
  XCTAssertTrue(isnan(AstryxTestProbesRequestIn(nil)));
  NSDictionary *snapshot = [NSJSONSerialization JSONObjectWithData:AstryxTestProbesSnapshotContent(3, @"{\"stackHosts\": 0}") options:0 error:nil];
  XCTAssertEqualObjects(snapshot[@"request"], @3);
  XCTAssertEqualObjects(snapshot[@"snapshot"], @{@"stackHosts" : @0});
}

- (void)testSceneDelegateOverridePointsAnswerWithoutAScene
{
  AstryxSceneDelegate *delegate = [AstryxSceneDelegate new];
  XCTAssertTrue([[delegate createRootViewController] isKindOfClass:[AstryxRootViewController class]]);
  UIWindow *window = [UIWindow new];
  [delegate configureWindow:window];
  XCTAssertEqualObjects(window.backgroundColor, UIColor.systemBackgroundColor);
  // The test bundle's Info.plist names no module: the executable's name stands in (the template's convention).
  XCTAssertTrue([delegate launchModuleName].length > 0);
  // Revision 1 (contract revisions stay at 1); the saved appearance override is the window's style before the window is
  // shown (AstryxAppearance).
  XCTAssertEqual(AstryxSceneDelegateRevision, 1);
}

@end
