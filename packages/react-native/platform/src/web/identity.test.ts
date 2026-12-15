// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view's TLS client-certificate answer (source check; real WebKit challenges are device evidence): a Preview
 * project's web view presents its project's certificate; in the app's own runtime the `app` certificate only when the
 * app runtime presents certificates and no project host is alive, and only for the view's pinned origin (never a
 * subresource or iframe on another host; a view with no pin presents nothing). The data store is untouched.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '../..');
const ios = fs.readFileSync(
  path.join(root, 'ios/web/AstryxWebContentView.mm'),
  'utf8',
);
// The Preview capability answers whether a host is alive, through core's registry (the web capability never imports it).
// A tree without the Preview capability (the open package's export) checks the web side only.
const HAS_PREVIEW = fs.existsSync(path.join(root, 'ios/preview'));
const host = HAS_PREVIEW
  ? fs.readFileSync(
      path.join(root, 'ios/preview/AstryxPreviewHostView.mm'),
      'utf8',
    )
  : '';
const registrations = HAS_PREVIEW
  ? fs.readFileSync(
      path.join(root, 'ios/preview/AstryxPreviewRegistrations.mm'),
      'utf8',
    )
  : '';

describe('AstryxWebView client certificate', () => {
  it('chooses the namespace: the project, else app only when declared and no project host is alive, else none', () => {
    expect(ios).toContain(
      'static NSString *_Nullable AstryxWebViewIdentityNamespace(NSString *_Nullable projectNamespace, BOOL appRuntimeIdentity, BOOL previewHostsLive)\n{\n  if (projectNamespace != nil) return projectNamespace;\n  if (appRuntimeIdentity && !previewHostsLive) return @"app";\n  return nil;\n}',
    );
    // Revision 8: a bundle view presents no identity to anyone; every other view asks the namespace rule.
    expect(ios).toContain(
      'NSString *ns = _bundleName != nil ? nil : AstryxWebViewIdentityNamespace(_dataNamespace, appPresents, AstryxWebViewPreviewHostsLive());',
    );
    // The open package's app runtime presents nothing: `appPresents` is NO unless the internal flavour reads the seam.
    expect(ios).toContain('  BOOL appPresents = NO;\n');
    // No Preview package registered (a standalone app): no live host.
    expect(ios).toContain(
      'AstryxPreviewHostsLiveCheck live = AstryxPlatformRegistry.shared.previewHostsLive;\n  return live != nil && live();',
    );
    if (HAS_PREVIEW) {
      expect(registrations).toContain(
        'registry.previewHostsLive = ^BOOL {\n    return AstryxPreviewHostsLive();\n  };',
      );
      // A *running* project host is what blocks the app's web-view identity: a host whose project stopped stays in the
      // live-hosts table (its views resolve as the project's while they drain) but no longer counts here.
      expect(host).toContain(
        'BOOL AstryxPreviewHostsLive(void)\n{\n  RCTAssertMainQueue();\n  for (AstryxPreviewHostView *host in AstryxLiveHosts()) {\n    if (host.isRunning) return YES;\n  }\n  return NO;\n}',
      );
      expect(host).toContain(
        '- (BOOL)isRunning\n{\n  return _factory != nil;\n}',
      );
    }
  });

  it('presents the app identity only to the pinned origin itself (scheme, host and port); no pin, nothing', () => {
    expect(ios).toContain(
      'if (_dataNamespace == nil && !AstryxChallengeIsPinnedOrigin(challenge.protectionSpace, _pinOrigin)) {\n    completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);\n    return;\n  }',
    );
    expect(ios).toContain(
      'if (pinOrigin == nil || space.host == nil || space.protocol == nil) return NO;',
    );
    expect(ios).toContain(
      'return [OriginOf(components.URL) isEqualToString:pinOrigin];',
    );
  });

  it('leaves the data store to the project namespace only (an app web view stays default or ephemeral)', () => {
    expect(ios).toContain('  _dataNamespace = ns;');
    expect(ios).not.toMatch(/_dataNamespace = @"app"/);
    expect(ios).not.toMatch(/AstryxWebsiteDataStoreIdentifier\(@"app"\)/);
  });
});
