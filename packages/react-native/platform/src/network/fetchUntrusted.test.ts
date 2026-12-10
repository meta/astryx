// Copyright (c) Meta Platforms, Inc. and affiliates.

// fetchUntrusted: the pure rules (URL acceptance, header sanitizing, hop rules, header record, charset) and the loop over
// the module (manual vs follow, same-host default, onRedirect, hop limit, Authorization dropped across hosts, https only,
// abort, body decoding), over a scripted module handle.
import {
  fetchUntrusted,
  UntrustedFetchRules,
  decodeBase64,
  UNTRUSTED_FETCH_DEFAULTS,
} from './fetchUntrusted';
import type {
  Spec,
  UntrustedFetchRequest,
  UntrustedFetchResult,
} from '../specs/NativeAstryxNetwork';

const b64 = (text: string) => Buffer.from(text, 'utf8').toString('base64');

function scripted(answers: Record<string, Partial<UntrustedFetchResult>>): {
  module: () => Spec;
  calls: UntrustedFetchRequest[];
} {
  const calls: UntrustedFetchRequest[] = [];
  const module = {
    getConstants: () => ({version: 5}),
    fetchUntrusted: async (request: UntrustedFetchRequest) => {
      calls.push(request);
      const answer = answers[request.url];
      if (!answer)
        return {
          status: 'error',
          reason: 'network',
          message: 'unscripted',
          httpStatus: 0,
          statusText: '',
          headers: [],
          url: request.url,
          bodyBase64: '',
          bytes: 0,
        };
      return {
        status: 'ok',
        reason: '',
        message: '',
        httpStatus: 200,
        statusText: 'OK',
        headers: [],
        url: request.url,
        bodyBase64: '',
        bytes: 0,
        ...answer,
      };
    },
  } as unknown as Spec;
  return {module: () => module, calls};
}

describe('the rules', () => {
  test('accepts absolute https URLs with a host and no credentials only', () => {
    expect(UntrustedFetchRules.acceptsUrl('https://example.com/a?b#c')).toBe(
      true,
    );
    expect(UntrustedFetchRules.acceptsUrl('https://[::1]:8443/')).toBe(true);
    for (const bad of [
      'http://example.com',
      'ftp://x',
      '//example.com',
      '/relative',
      'https://user:pw@example.com/',
      'not a url',
      'data:text/html,hi',
      'mailto:a@b.example',
    ]) {
      expect([bad, UntrustedFetchRules.acceptsUrl(bad)]).toEqual([bad, false]);
    }
  });

  test('drops cookie, proxy, hop-by-hop and framing headers; keeps Authorization and the rest, names lower-cased', () => {
    const sent = UntrustedFetchRules.sanitizeHeaders({
      Accept: 'text/html',
      Cookie: 'a=b',
      Authorization: 'Bearer t',
      'Proxy-Authorization': 'x',
      Host: 'evil',
      'Content-Length': '3',
      Connection: 'close',
      Origin: 'https://a',
      Referer: 'https://a',
      'X-Custom': 'ok',
      Bad: 'line\r\nbreak',
    });
    expect(sent).toEqual([
      {name: 'accept', value: 'text/html'},
      {name: 'authorization', value: 'Bearer t'},
      {name: 'x-custom', value: 'ok'},
    ]);
    expect(UntrustedFetchRules.sanitizeHeaders(undefined)).toEqual([]);
  });

  test('a hop to another host drops Authorization; the same host keeps it', () => {
    const headers = [
      {name: 'accept', value: '*/*'},
      {name: 'authorization', value: 'Bearer t'},
    ];
    expect(
      UntrustedFetchRules.headersForHop(
        headers,
        'https://a.example/x',
        'https://a.example/y',
      ),
    ).toEqual(headers);
    expect(
      UntrustedFetchRules.headersForHop(
        headers,
        'https://a.example/x',
        'https://A.example:443/y',
      ),
    ).toEqual(headers);
    expect(
      UntrustedFetchRules.headersForHop(
        headers,
        'https://a.example/x',
        'https://b.example/y',
      ),
    ).toEqual([{name: 'accept', value: '*/*'}]);
    expect(
      UntrustedFetchRules.headersForHop(
        headers,
        'https://a.example/x',
        'https://a.example:8443/y',
      ),
    ).toEqual([{name: 'accept', value: '*/*'}]);
  });

  test('the next URL resolves Location against the current URL and must be https', () => {
    expect(
      UntrustedFetchRules.nextUrl('https://a.example/dir/page', '../other?x=1'),
    ).toBe('https://a.example/other?x=1');
    expect(
      UntrustedFetchRules.nextUrl('https://a.example/', 'https://b.example/'),
    ).toBe('https://b.example/');
    expect(
      UntrustedFetchRules.nextUrl('https://a.example/', 'http://a.example/'),
    ).toBeNull();
    expect(
      UntrustedFetchRules.nextUrl('https://a.example/', '//b.example/x'),
    ).toBe('https://b.example/x');
    expect(
      UntrustedFetchRules.nextUrl('https://a.example/', undefined),
    ).toBeNull();
    expect(UntrustedFetchRules.nextUrl('https://a.example/', '  ')).toBeNull();
    expect(
      UntrustedFetchRules.nextUrl(
        'https://a.example/',
        'https://u:p@b.example/',
      ),
    ).toBeNull();
  });

  test('the same-host default, redirect statuses, the header record, the charset', () => {
    expect(
      UntrustedFetchRules.sameHost(
        'https://a.example/',
        'https://a.example:443/x',
      ),
    ).toBe(true);
    expect(
      UntrustedFetchRules.sameHost(
        'https://a.example/',
        'https://www.a.example/',
      ),
    ).toBe(false);
    expect(
      [301, 302, 303, 307, 308].every(UntrustedFetchRules.isRedirect),
    ).toBe(true);
    expect([200, 204, 304, 404].some(UntrustedFetchRules.isRedirect)).toBe(
      false,
    );
    expect(
      UntrustedFetchRules.headerRecord([
        {name: 'Content-Type', value: 'text/html; charset=ISO-8859-1'},
        {name: 'Set-Cookie', value: 'a=1'},
        {name: 'set-cookie', value: 'b=2'},
        {name: 7, value: 'x'},
      ]),
    ).toEqual({
      'content-type': 'text/html; charset=ISO-8859-1',
      'set-cookie': 'a=1, b=2',
    });
    expect(UntrustedFetchRules.charsetOf('text/html; charset=ISO-8859-1')).toBe(
      'iso-8859-1',
    );
    expect(UntrustedFetchRules.charsetOf('text/html; charset="UTF-16"')).toBe(
      'utf-16',
    );
    expect(UntrustedFetchRules.charsetOf('application/json')).toBe('utf-8');
    expect(UntrustedFetchRules.charsetOf(undefined)).toBe('utf-8');
  });

  test('base64 decodes, padding or not, whitespace ignored', () => {
    expect(Buffer.from(decodeBase64(b64('héllo wörld'))).toString('utf8')).toBe(
      'héllo wörld',
    );
    expect(Array.from(decodeBase64('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(decodeBase64('AQ'))).toEqual([1]);
    expect(Array.from(decodeBase64('AQ==\n'))).toEqual([1]);
    expect(decodeBase64('').length).toBe(0);
    expect(decodeBase64('not*base64').length).toBe(0);
  });
});

describe('the call', () => {
  test('refuses non-https URLs and methods other than GET/HEAD before touching native', async () => {
    const {module, calls} = scripted({});
    const bad = await fetchUntrusted(module, 'http://a.example/');
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.reason).toBe('invalid-url');
    const method = await fetchUntrusted(module, 'https://a.example/', {
      method: 'POST' as never,
    });
    expect(method.ok).toBe(false);
    if (!method.ok) expect(method.reason).toBe('invalid-request');
    expect(calls).toEqual([]);
  });

  test('a 200: status, headers, final URL, text decoded with the charset, arrayBuffer bytes; sanitized headers and defaults go native', async () => {
    const {module, calls} = scripted({
      'https://a.example/page': {
        headers: [{name: 'Content-Type', value: 'text/plain; charset=utf-8'}],
        bodyBase64: b64('hi ✓'),
        bytes: 6,
      },
    });
    const result = await fetchUntrusted(module, 'https://a.example/page', {
      headers: {Cookie: 'no', Accept: 'text/plain'},
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.status).toBe(200);
    expect(result.url).toBe('https://a.example/page');
    expect(result.redirected).toBe(false);
    expect(result.headers['content-type']).toBe('text/plain; charset=utf-8');
    expect(await result.text()).toBe('hi ✓');
    expect(new Uint8Array(await result.arrayBuffer()).length).toBe(6);
    expect(calls).toEqual([
      {
        url: 'https://a.example/page',
        method: 'GET',
        headers: [{name: 'accept', value: 'text/plain'}],
        connectTimeoutMs: UNTRUSTED_FETCH_DEFAULTS.connectTimeoutMs,
        totalTimeoutMs: UNTRUSTED_FETCH_DEFAULTS.totalTimeoutMs,
      },
    ]);
  });

  test('manual (the default) returns the 3xx itself; nothing is followed', async () => {
    const {module, calls} = scripted({
      'https://a.example/': {
        httpStatus: 302,
        statusText: 'Found',
        headers: [{name: 'Location', value: 'https://internal.example/login'}],
      },
    });
    const result = await fetchUntrusted(module, 'https://a.example/');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.status).toBe(302);
      expect(result.headers.location).toBe('https://internal.example/login');
      expect(result.redirected).toBe(false);
    }
    expect(calls).toHaveLength(1);
  });

  test('follow: the same host by default, another host refused; onRedirect decides; Authorization dropped across hosts; the hop limit', async () => {
    const {module, calls} = scripted({
      'https://a.example/1': {
        httpStatus: 301,
        headers: [{name: 'Location', value: '/2'}],
      },
      'https://a.example/2': {
        httpStatus: 302,
        headers: [{name: 'Location', value: 'https://b.example/3'}],
      },
      'https://b.example/3': {httpStatus: 200, bodyBase64: b64('done')},
    });
    const sameHostOnly = await fetchUntrusted(module, 'https://a.example/1', {
      redirect: 'follow',
      headers: {Authorization: 'Bearer t'},
    });
    expect(sameHostOnly.ok).toBe(false);
    if (!sameHostOnly.ok) expect(sameHostOnly.reason).toBe('redirect-refused');
    expect(calls.map(c => c.url)).toEqual([
      'https://a.example/1',
      'https://a.example/2',
    ]);
    expect(calls[1]!.headers).toEqual([
      {name: 'authorization', value: 'Bearer t'},
    ]); // the same host keeps it
    calls.length = 0;
    const hops: [string, number][] = [];
    const allowed = await fetchUntrusted(module, 'https://a.example/1', {
      redirect: 'follow',
      headers: {Authorization: 'Bearer t'},
      onRedirect: (next, hop) => {
        hops.push([next, hop]);
        return true;
      },
    });
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.status).toBe(200);
      expect(allowed.url).toBe('https://b.example/3');
      expect(allowed.redirected).toBe(true);
      expect(await allowed.text()).toBe('done');
    }
    expect(hops).toEqual([
      ['https://a.example/2', 1],
      ['https://b.example/3', 2],
    ]);
    expect(calls[2]!.headers).toEqual([]); // another host: Authorization gone
    calls.length = 0;
    const limited = await fetchUntrusted(module, 'https://a.example/1', {
      redirect: 'follow',
      maxRedirects: 1,
      onRedirect: () => true,
    });
    expect(limited.ok).toBe(false);
    if (!limited.ok) expect(limited.reason).toBe('redirect-refused');
    expect(calls).toHaveLength(2);
  });

  test('follow: an http Location is refused even when onRedirect says yes', async () => {
    const {module} = scripted({
      'https://a.example/': {
        httpStatus: 302,
        headers: [{name: 'Location', value: 'http://a.example/plain'}],
      },
    });
    const result = await fetchUntrusted(module, 'https://a.example/', {
      redirect: 'follow',
      onRedirect: () => true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe('redirect-refused');
  });

  test('a native error, an absent module, an old binary and an abort each fail with their reason', async () => {
    const {module} = scripted({});
    const network = await fetchUntrusted(module, 'https://a.example/');
    expect(network.ok).toBe(false);
    if (!network.ok) expect(network.reason).toBe('network');
    const absent = await fetchUntrusted(() => null, 'https://a.example/');
    expect(absent.ok).toBe(false);
    if (!absent.ok) expect(absent.reason).toBe('no-module');
    const old = await fetchUntrusted(
      () => ({getConstants: () => ({version: 4})}) as unknown as Spec,
      'https://a.example/',
    );
    expect(old.ok).toBe(false);
    if (!old.ok) expect(old.reason).toBe('unsupported');
    const controller = new AbortController();
    controller.abort();
    const aborted = await fetchUntrusted(module, 'https://a.example/', {
      signal: controller.signal,
    });
    expect(aborted.ok).toBe(false);
    if (!aborted.ok) expect(aborted.reason).toBe('aborted');
  });

  test('maxBytes goes native only when set; HEAD is passed through', async () => {
    const {module, calls} = scripted({'https://a.example/': {}});
    await fetchUntrusted(module, 'https://a.example/', {
      method: 'HEAD',
      maxBytes: 1024.7,
    });
    expect(calls[0]!.method).toBe('HEAD');
    expect(calls[0]!.maxBytes).toBe(1024);
    await fetchUntrusted(module, 'https://a.example/');
    expect('maxBytes' in calls[1]!).toBe(false);
  });
});
