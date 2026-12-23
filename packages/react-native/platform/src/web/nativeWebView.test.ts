// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web view's host-prop mapping (src/web/NativeWebView.tsx): a registered session crosses as its id alone; the flat
// session props stay for one revision; error and block reasons the seam names pass through; a bundle source crosses as
// its name and path (revision 8) and is refused before anything crosses where the binary cannot show it.
import {
  blockedReason,
  sessionHostProps,
  sessionRefusal,
  sourceHostProps,
  sourceRefusal,
  sourceUrl,
  webErrorReason,
} from './NativeWebView';

test('a session id crosses alone; the flat options keep their props; nothing for no session', () => {
  expect(sessionHostProps({sessionId: 'ws-1'})).toEqual({sessionId: 'ws-1'});
  expect(sessionHostProps({sessionId: ''})).toEqual({});
  expect(
    sessionHostProps({
      isEphemeral: true,
      pin: {origin: 'https://docs.example.com'},
    }),
  ).toEqual({ephemeral: true, pinnedOrigin: 'https://docs.example.com'});
  expect(sessionHostProps(undefined)).toEqual({});
});

test('a sessionId naming no session is refused by the seam (invalid-config: the host cannot tell an empty id from none); everything else crosses', () => {
  expect(sessionRefusal({sessionId: ''})).toEqual({
    reason: 'invalid-config',
    message: expect.stringContaining('session.sessionId names no session'),
  });
  expect(sessionRefusal({sessionId: undefined as never})).toEqual({
    reason: 'invalid-config',
    message: expect.stringContaining('AstryxWebSessions.create'),
  });
  expect(sessionRefusal({sessionId: 'ws-1'})).toBeNull();
  expect(sessionRefusal({isEphemeral: true})).toBeNull();
  expect(sessionRefusal({})).toBeNull();
  expect(sessionRefusal(undefined)).toBeNull();
});

test('allowsPageStorage false is refused as unsupported where the web view is before revision 7, and crosses where it is not (revision 7)', () => {
  expect(sessionRefusal({allowsPageStorage: false}, () => false)).toEqual({
    reason: 'unsupported',
    message: expect.stringContaining('pageStorage'),
  });
  expect(
    sessionRefusal({isEphemeral: true, allowsPageStorage: false}, () => true),
  ).toBeNull();
  expect(sessionRefusal({allowsPageStorage: true}, () => false)).toBeNull();
  // Without the info module nothing is claimed (the default probe): refused.
  expect(sessionRefusal({allowsPageStorage: false})).toEqual(
    expect.objectContaining({reason: 'unsupported'}),
  );
});

test('revision 4 reasons: invalid-config and scheme; revision 8: unsupported passes through (Android serves no bundles yet)', () => {
  expect(webErrorReason('invalid-config')).toBe('invalid-config');
  expect(webErrorReason('unsupported')).toBe('unsupported');
  expect(webErrorReason('something-new')).toBe('error');
  expect(blockedReason('scheme')).toBe('scheme');
  expect(blockedReason(undefined)).toBe('pin');
});

test('revision 8: a bundle source crosses as bundleName (and bundlePath when given); its failure URL is the page under astryx-bundle://', () => {
  expect(sourceHostProps({bundle: {name: 'viewer'}})).toEqual({
    bundleName: 'viewer',
  });
  expect(
    sourceHostProps({bundle: {name: 'viewer', path: '/index.html?id=1'}}),
  ).toEqual({bundleName: 'viewer', bundlePath: '/index.html?id=1'});
  expect(sourceHostProps({uri: 'https://example.com/'})).toEqual({
    url: 'https://example.com/',
  });
  expect(sourceHostProps({html: '<p>hi</p>'})).toEqual({html: '<p>hi</p>'});
  expect(sourceUrl({bundle: {name: 'viewer'}})).toBe(
    'astryx-bundle://viewer/index.html',
  );
  expect(sourceUrl({bundle: {name: 'viewer', path: '/a/b.html?x=1'}})).toBe(
    'astryx-bundle://viewer/a/b.html?x=1',
  );
  expect(sourceUrl({uri: 'https://example.com/'})).toBe('https://example.com/');
});
