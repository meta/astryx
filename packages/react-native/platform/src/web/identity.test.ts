// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view's TLS client-certificate answer (source check; real WebKit challenges are device evidence): a hosted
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

describe('AstryxWebView client certificate', () => {
  it('chooses the namespace: the project, else app only when declared and no project host is alive, else none', () => {
    expect(ios).toContain(
      'static NSString *_Nullable AstryxWebViewIdentityNamespace(NSString *_Nullable projectNamespace, BOOL appRuntimeIdentity, BOOL projectHostsLive)\n{\n  if (projectNamespace != nil) return projectNamespace;\n  if (appRuntimeIdentity && !projectHostsLive) return @"app";\n  return nil;\n}',
    );
    // Revision 8: a bundle view presents no identity to anyone; every other view asks the namespace rule.
    expect(ios).toContain(
      'NSString *ns = _bundleName != nil ? nil : AstryxWebViewIdentityNamespace(_dataNamespace, appPresents, projectHostsLive);',
    );
    // The open package's app runtime presents nothing: `appPresents` is NO unless the internal flavour reads the seam.
    expect(ios).toContain('  BOOL appPresents = NO;\n');
    // Without a project host no host is alive: `projectHostsLive` is NO unless the internal flavour asks the host.
    expect(ios).toContain('  BOOL projectHostsLive = NO;\n');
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
