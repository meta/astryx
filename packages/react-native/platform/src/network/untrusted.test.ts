// Copyright (c) Meta Platforms, Inc. and affiliates.

// Content-chosen URLs and the identity: the marker header by default, the app's exact-host opt-in, wildcards refused.
import {
  contentIdentityHosts,
  isContentIdentityHost,
  isExactHost,
  looksLikeGeneralHost,
  NO_IDENTITY_HEADER,
  resetContentIdentityHostsForTesting,
  setContentIdentityHosts,
  untrustedImageSource,
  untrustedRequestHeaders,
} from './untrusted';

afterEach(() => resetContentIdentityHostsForTesting());

test('a content URL gets the no-identity marker by default, the caller headers kept', () => {
  expect(untrustedRequestHeaders('https://intranet.example.com/a.png')).toEqual(
    {[NO_IDENTITY_HEADER]: '1'},
  );
  expect(
    untrustedRequestHeaders('https://cdn.example.com/a.png', {
      Accept: 'image/*',
    }),
  ).toEqual({Accept: 'image/*', [NO_IDENTITY_HEADER]: '1'});
  expect(untrustedImageSource('https://cdn.example.com/a.png')).toEqual({
    uri: 'https://cdn.example.com/a.png',
    headers: {[NO_IDENTITY_HEADER]: '1'},
  });
  expect(untrustedRequestHeaders('not a url')).toEqual({
    [NO_IDENTITY_HEADER]: '1',
  });
});

test('every spelling of a caller marker is replaced: exactly one marker key, value "1"', () => {
  const url = 'https://cdn.example.com/a.png';
  for (const name of [
    'x-astryx-no-identity',
    'X-ASTRYX-NO-IDENTITY',
    'x-Astryx-No-identity',
    NO_IDENTITY_HEADER,
  ]) {
    for (const value of ['0', '1']) {
      const result = untrustedRequestHeaders(url, {
        Accept: 'image/*',
        [name]: value,
      });
      expect(result).toEqual({Accept: 'image/*', [NO_IDENTITY_HEADER]: '1'});
      expect(
        Object.keys(result).filter(
          key => key.toLowerCase() === 'x-astryx-no-identity',
        ),
      ).toEqual([NO_IDENTITY_HEADER]);
    }
  }
  // Several spellings at once still yield one key.
  expect(
    untrustedRequestHeaders(url, {
      'x-astryx-no-identity': '0',
      'X-Astryx-No-Identity': '0',
      'X-ASTRYX-NO-IDENTITY': '1',
    }),
  ).toEqual({[NO_IDENTITY_HEADER]: '1'});
  // No caller headers at all.
  expect(Object.keys(untrustedRequestHeaders(url))).toEqual([
    NO_IDENTITY_HEADER,
  ]);
  expect(
    untrustedImageSource(url, {'x-astryx-no-identity': '0'}).headers,
  ).toEqual({[NO_IDENTITY_HEADER]: '1'});
});

test('an opted-in exact host loses the marker; others keep it; the match is exact and case-insensitive on the URL', () => {
  const result = setContentIdentityHosts([
    'intranet.example.com',
    'files.example.com',
  ]);
  expect(result).toEqual({
    accepted: ['intranet.example.com', 'files.example.com'],
    refused: [],
    warnings: [],
  });
  expect(contentIdentityHosts()).toEqual([
    'intranet.example.com',
    'files.example.com',
  ]);
  expect(isContentIdentityHost('https://INTRANET.example.com/x')).toBe(true);
  expect(
    untrustedRequestHeaders('https://intranet.example.com/a.png', {
      Accept: 'image/*',
    }),
  ).toEqual({Accept: 'image/*'});
  expect(isContentIdentityHost('https://docs.intranet.example.com/x')).toBe(
    false,
  ); // a subdomain is another host
  expect(
    isContentIdentityHost('https://intranet.example.com.evil.example/x'),
  ).toBe(false);
  expect(isContentIdentityHost('https://intranet.example.com:8443/x')).toBe(
    true,
  ); // the port is not part of the host rule
  expect(untrustedRequestHeaders('https://other.example.com/a.png')).toEqual({
    [NO_IDENTITY_HEADER]: '1',
  });
});

test('wildcards, schemes, ports, paths, upper case and empties are refused, never normalized', () => {
  const result = setContentIdentityHosts([
    '*.example.com',
    'https://a.example.com',
    'a.example.com:443',
    'a.example.com/path',
    'A.Example.com',
    '',
    'ok.example.com',
    '-bad.example.com',
  ]);
  expect(result.accepted).toEqual(['ok.example.com']);
  expect(result.refused).toEqual([
    '*.example.com',
    'https://a.example.com',
    'a.example.com:443',
    'a.example.com/path',
    'A.Example.com',
    '',
    '-bad.example.com',
  ]);
  expect(isExactHost('localhost')).toBe(true);
  expect(isExactHost('a.b.c.example')).toBe(true);
  expect(isExactHost('*.example')).toBe(false);
});

test('a general-looking host is accepted with a warning: www. or a bare two-label domain', () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    const result = setContentIdentityHosts([
      'www.example.com',
      'example.com',
      'cdn.images.example.com',
      'localhost',
    ]);
    expect(result.accepted).toEqual([
      'www.example.com',
      'example.com',
      'cdn.images.example.com',
      'localhost',
    ]);
    expect(result.warnings).toHaveLength(2);
    expect(result.warnings[0]).toContain(
      '"www.example.com" looks like a general host',
    );
    expect(result.warnings[1]).toContain(
      '"example.com" looks like a general host',
    );
    expect(warn).toHaveBeenCalledTimes(2);
    expect(looksLikeGeneralHost('cdn.images.example.com')).toBe(false);
  } finally {
    warn.mockRestore();
  }
});

test('setting the list again replaces it', () => {
  setContentIdentityHosts(['a.example.com']);
  setContentIdentityHosts([]);
  expect(contentIdentityHosts()).toEqual([]);
  expect(isContentIdentityHost('https://a.example.com/')).toBe(false);
});
