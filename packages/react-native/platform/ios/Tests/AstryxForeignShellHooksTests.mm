// Copyright (c) Meta Platforms, Inc. and affiliates.

// The launch steps for a shell the platform did not write (app/AstryxForeignShellHooks.h): they stay out of an app that
// runs the platform's own scene delegate (or a subclass), and apply to an app's own scene delegate, an unknown class
// and an app without a scene manifest; the root controller follows Info.plist's view-controller-based status bar key;
// a launch argument picks a module the test build's Info.plist lists, as AstryxSceneDelegate does, only in a foreign shell.
#import <XCTest/XCTest.h>

#import "AstryxForeignShellHooks.h"
#import "AstryxSceneDelegate.h"
#import "AstryxShellConfiguration.h"

/** A generated shell's scene delegate: `class SceneDelegate: AstryxSceneDelegate {}`. */
@interface AstryxForeignShellTestsPlatformSceneDelegate : AstryxSceneDelegate
@end
@implementation AstryxForeignShellTestsPlatformSceneDelegate
@end

/** An app's own scene delegate stand-in (a plain UIResponder + UIWindowSceneDelegate, as a framework's scene delegate is). */
@interface AstryxForeignShellTestsAppSceneDelegate : UIResponder <UIWindowSceneDelegate>
@end
@implementation AstryxForeignShellTestsAppSceneDelegate
@end

static NSDictionary *AstryxSceneManifestInfo(NSString *className)
{
  return @{
    @"UIApplicationSceneManifest" : @{
      @"UIApplicationSupportsMultipleScenes" : @NO,
      @"UISceneConfigurations" : @{@"UIWindowSceneSessionRoleApplication" : @[ @{@"UISceneConfigurationName" : @"Default Configuration", @"UISceneDelegateClassName" : className} ]},
    },
  };
}

@interface AstryxForeignShellHooksTests : XCTestCase
@end

@implementation AstryxForeignShellHooksTests

- (void)testThePlatformShellRunsTheStepsItself
{
  XCTAssertFalse(AstryxForeignShellHooksApply(AstryxSceneManifestInfo(@"AstryxSceneDelegate")));
  XCTAssertFalse(AstryxForeignShellHooksApply(AstryxSceneManifestInfo(NSStringFromClass([AstryxForeignShellTestsPlatformSceneDelegate class]))));
}

- (void)testAForeignShellGetsTheHooks
{
  XCTAssertTrue(AstryxForeignShellHooksApply(AstryxSceneManifestInfo(NSStringFromClass([AstryxForeignShellTestsAppSceneDelegate class]))));
  // A class name the binary does not have (a typo, a stripped class): not the platform's shell.
  XCTAssertTrue(AstryxForeignShellHooksApply(AstryxSceneManifestInfo(@"NoSuchSceneDelegate")));
  // No scene manifest (an app-delegate-only app) and malformed manifests.
  XCTAssertTrue(AstryxForeignShellHooksApply(@{}));
  XCTAssertTrue(AstryxForeignShellHooksApply(@{@"UIApplicationSceneManifest" : @"x"}));
  XCTAssertTrue(AstryxForeignShellHooksApply(@{@"UIApplicationSceneManifest" : @{@"UISceneConfigurations" : @{@"UIWindowSceneSessionRoleApplication" : @[ @1, @{} ]}}}));
}

- (void)testAnyPlatformSceneConfigurationKeepsTheHooksOut
{
  NSDictionary *info = @{
    @"UIApplicationSceneManifest" : @{
      @"UISceneConfigurations" : @{@"UIWindowSceneSessionRoleApplication" : @[
        @{@"UISceneDelegateClassName" : NSStringFromClass([AstryxForeignShellTestsAppSceneDelegate class])},
        @{@"UISceneDelegateClassName" : NSStringFromClass([AstryxForeignShellTestsPlatformSceneDelegate class])},
      ]},
    },
  };
  XCTAssertFalse(AstryxForeignShellHooksApply(info));
}

- (void)testALaunchArgumentPicksAListedModuleInAForeignShell
{
  NSMutableDictionary *info = [AstryxSceneManifestInfo(NSStringFromClass([AstryxForeignShellTestsAppSceneDelegate class])) mutableCopy];
  info[@"AstryxLaunchModules"] = @[ @"FixtureMock", @"FixturePerf" ];
  info[@"AstryxLaunchModuleArguments"] = @[ @"AstryxLaunchModule", @"FixtureModule" ];
  // The platform's argument and an app's alias, as AstryxSceneDelegate reads them.
  XCTAssertEqualObjects(AstryxForeignShellLaunchModule(info, AstryxLaunchArguments(@[ @"app", @"-AstryxLaunchModule", @"FixtureMock" ])), @"FixtureMock");
  XCTAssertEqualObjects(AstryxForeignShellLaunchModule(info, AstryxLaunchArguments(@[ @"app", @"-FixtureModule", @"FixturePerf" ])), @"FixturePerf");
  // No argument, an unlisted module, an empty value: keep the shell's module (its own `main`).
  XCTAssertNil(AstryxForeignShellLaunchModule(info, @{}));
  XCTAssertNil(AstryxForeignShellLaunchModule(info, nil));
  XCTAssertNil(AstryxForeignShellLaunchModule(info, @{@"AstryxLaunchModule" : @"Other"}));
  XCTAssertNil(AstryxForeignShellLaunchModule(info, @{@"AstryxLaunchModule" : @""}));
  // An alias the build does not list is not read.
  [info removeObjectForKey:@"AstryxLaunchModuleArguments"];
  XCTAssertNil(AstryxForeignShellLaunchModule(info, @{@"FixtureModule" : @"FixtureMock"}));
  XCTAssertEqualObjects(AstryxForeignShellLaunchModule(info, @{@"AstryxLaunchModule" : @"FixtureMock"}), @"FixtureMock");
}

- (void)testAShippedBuildWithNoListNeverChangesItsModule
{
  NSDictionary *info = AstryxSceneManifestInfo(NSStringFromClass([AstryxForeignShellTestsAppSceneDelegate class]));
  XCTAssertNil(AstryxForeignShellLaunchModule(info, @{@"AstryxLaunchModule" : @"FixtureMock"}));
  NSMutableDictionary *malformed = [info mutableCopy];
  malformed[@"AstryxLaunchModules"] = @"FixtureMock";
  XCTAssertNil(AstryxForeignShellLaunchModule(malformed, @{@"AstryxLaunchModule" : @"FixtureMock"}));
}

- (void)testThePlatformShellSelectsItsOwnModule
{
  // Inert under the platform's shell: AstryxSceneDelegate makes the selection itself, so nothing selects twice.
  NSMutableDictionary *info = [AstryxSceneManifestInfo(NSStringFromClass([AstryxForeignShellTestsPlatformSceneDelegate class])) mutableCopy];
  info[@"AstryxLaunchModules"] = @[ @"FixtureMock" ];
  XCTAssertNil(AstryxForeignShellLaunchModule(info, @{@"AstryxLaunchModule" : @"FixtureMock"}));
}

- (void)testTheTestHostIsNotInstalledByTheseTests
{
  // The XCTest bundle never runs +install (no app shell calls AstryxAppLifecycle here), so nothing here observes windows.
  XCTAssertFalse([AstryxForeignShellHooks isInstalled]);
}

@end
