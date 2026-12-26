// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Host services seam (platform/hostServices): the React Native core defaults, a provider that fills some services and
 * inherits the rest, and the library's own uses (an `href` with no LinkProvider opens through the host's `links`; a
 * failed open is reported through the host's logger). Render-model facts with core modules mocked.
 */
import {readdirSync, readFileSync} from 'fs';
import {join, relative} from 'path';
import React from 'react';
import {Linking, Pressable, Share} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {useOpenURL} from '../internal/link';
import {
  DEFAULT_HOST_SERVICES,
  HostServicesProvider,
  mergeHostServices,
  useHostServices,
  type HostServices,
} from './hostServices';

afterEach(() => jest.restoreAllMocks());

function Read({onRead}: {onRead: (services: HostServices) => void}) {
  onRead(useHostServices());
  return null;
}

describe('host services defaults', () => {
  it('open links through Linking (false when nothing handles it), share through Share, and never reject', async () => {
    jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('no app'));
    await expect(
      DEFAULT_HOST_SERVICES.links.open('https://example.com'),
    ).resolves.toBe(true);
    await expect(DEFAULT_HOST_SERVICES.links.open('weird://x')).resolves.toBe(
      false,
    );
    jest.spyOn(Linking, 'canOpenURL').mockRejectedValueOnce(new Error('no'));
    await expect(
      DEFAULT_HOST_SERVICES.links.canOpen('weird://x'),
    ).resolves.toBe(false);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValueOnce({
        action: Share.sharedAction,
        activityType: undefined,
      })
      .mockResolvedValueOnce({
        action: Share.dismissedAction,
        activityType: undefined,
      })
      .mockRejectedValueOnce(new Error('x'));
    await expect(
      DEFAULT_HOST_SERVICES.share.share({message: 'Hi', title: 'T'}),
    ).resolves.toBe('shared');
    expect(share).toHaveBeenLastCalledWith({message: 'Hi', title: 'T'});
    await expect(
      DEFAULT_HOST_SERVICES.share.share({url: 'https://a.b'}),
    ).resolves.toBe('dismissed');
    await expect(
      DEFAULT_HOST_SERVICES.share.share({message: 'x'}),
    ).resolves.toBe('unavailable');
  });

  it('never throw either: React Native validates an empty URL and empty share content synchronously', async () => {
    jest.spyOn(Linking, 'openURL').mockImplementation(() => {
      throw new Error('Invalid URL: cannot be empty');
    });
    jest.spyOn(Linking, 'canOpenURL').mockImplementation(() => {
      throw new Error('Invalid URL: cannot be empty');
    });
    jest.spyOn(Share, 'share').mockImplementation(() => {
      throw new Error('At least one of URL and message is required');
    });
    await expect(DEFAULT_HOST_SERVICES.links.open('')).resolves.toBe(false);
    await expect(DEFAULT_HOST_SERVICES.links.canOpen('')).resolves.toBe(false);
    await expect(DEFAULT_HOST_SERVICES.share.share({})).resolves.toBe(
      'unavailable',
    );
  });

  it('log warnings and errors to the console in development, and drop debug messages', () => {
    const debug = jest.spyOn(console, 'debug').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const {logger} = DEFAULT_HOST_SERVICES;
    logger.debug('list', 'measured', {rows: 3});
    logger.warn('list', 'no key');
    logger.error('list', 'failed', {code: 1});
    expect(debug).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('[list] no key');
    expect(error).toHaveBeenCalledWith('[list] failed', {code: 1});
  });

  it('answer flag fallbacks, drop analytics, and mark without throwing where performance is missing', () => {
    expect(DEFAULT_HOST_SERVICES.flags.getBool('any', true)).toBe(true);
    expect(DEFAULT_HOST_SERVICES.flags.getString('any', 'x')).toBe('x');
    expect(() =>
      DEFAULT_HOST_SERVICES.analytics.event('e', {a: 1}),
    ).not.toThrow();
    expect(() => DEFAULT_HOST_SERVICES.performance.mark('m')).not.toThrow();
    expect(() =>
      DEFAULT_HOST_SERVICES.performance.measure('m', 'never-marked'),
    ).not.toThrow();
  });
});

describe('HostServicesProvider', () => {
  it('fills the services it names, inherits the rest from above, and reads the defaults with no provider', () => {
    let read!: HostServices;
    const flags = {getBool: () => true, getString: () => 'on'};
    const analytics = {event: jest.fn()};
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HostServicesProvider services={{flags}}>
          <HostServicesProvider services={{analytics}}>
            <Read onRead={services => (read = services)} />
          </HostServicesProvider>
        </HostServicesProvider>,
      );
    });
    expect(read.flags).toBe(flags);
    expect(read.analytics).toBe(analytics);
    expect(read.links).toBe(DEFAULT_HOST_SERVICES.links);
    act(() => tree.unmount());
    act(() => {
      tree = renderer.create(<Read onRead={services => (read = services)} />);
    });
    expect(read).toBe(DEFAULT_HOST_SERVICES);
    expect(mergeHostServices(DEFAULT_HOST_SERVICES, undefined)).toBe(
      DEFAULT_HOST_SERVICES,
    );
    act(() => tree.unmount());
  });

  it('routes an href with no LinkProvider through the host links, and reports a failed open through the host logger', async () => {
    const open = jest.fn((url: string) =>
      Promise.resolve(url.startsWith('app:')),
    );
    const logger = {debug: jest.fn(), warn: jest.fn(), error: jest.fn()};
    let openURL!: (href: string) => void;
    function Opener() {
      openURL = useOpenURL();
      return <Pressable />;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HostServicesProvider
          services={{
            links: {open, canOpen: () => Promise.resolve(true)},
            logger,
          }}>
          <Opener />
        </HostServicesProvider>,
      );
    });
    await act(async () => openURL('app://ok'));
    await act(async () => openURL('https://nobody'));
    expect(open.mock.calls.map(call => call[0])).toEqual([
      'app://ok',
      'https://nobody',
    ]);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledWith(
      'astryx/link',
      'Could not open https://nobody: nothing handled it',
    );
    act(() => tree.unmount());
  });

  it('reports a host links service that breaks its contract (rejects or throws) instead of leaving it unhandled', async () => {
    const logger = {debug: jest.fn(), warn: jest.fn(), error: jest.fn()};
    const open = jest
      .fn<Promise<boolean>, [string]>()
      .mockImplementationOnce(() => Promise.reject(new Error('router down')))
      .mockImplementationOnce(() => {
        throw new Error('not ready');
      });
    let openURL!: (href: string) => void;
    function Opener() {
      openURL = useOpenURL();
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HostServicesProvider
          services={{
            links: {open, canOpen: () => Promise.resolve(true)},
            logger,
          }}>
          <Opener />
        </HostServicesProvider>,
      );
    });
    await act(async () => openURL('app://a'));
    await act(async () => openURL('app://b'));
    expect(logger.warn.mock.calls).toEqual([
      ['astryx/link', 'Could not open app://a: router down'],
      ['astryx/link', 'Could not open app://b: not ready'],
    ]);
    act(() => tree.unmount());
  });
});

describe("the library's own reads", () => {
  // The services the library itself reads (README-internal "Host services: what an open app gets"); the rest are for
  // apps and engines, so a host that fills only these two changes the library's behaviour.
  const LIBRARY_READS = new Set(['links', 'logger']);

  function sources(dir: string): string[] {
    return readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        return sources(path);
      }
      return /\.tsx?$/.test(entry.name) &&
        !/\.test\.tsx?$|\.typecheck\.ts$/.test(entry.name)
        ? [path]
        : [];
    });
  }

  /**
   * The source with comments and the text of string and template literals blanked (newlines kept), so a mention of the
   * hook there is not a read; the code inside a template's `${…}` stays. Regular-expression literals are not parsed.
   */
  function stripSource(text: string): string {
    let out = '';
    const blank = (chunk: string) => chunk.replace(/[^\n]/g, ' ');
    // The brace depth at which each open template `${…}` started, innermost last.
    const expressions: number[] = [];
    let depth = 0;
    // Blanks a template literal's text from `from` up to its closing backtick or next `${`; returns the next index.
    const template = (from: number): number => {
      let stop = from;
      while (
        stop < text.length &&
        text[stop] !== '`' &&
        text.slice(stop, stop + 2) !== '${'
      ) {
        stop += text[stop] === '\\' ? 2 : 1;
      }
      out += blank(text.slice(from, stop));
      if (text.slice(stop, stop + 2) === '${') {
        expressions.push(depth);
        depth += 1;
        out += '${';
        return stop + 2;
      }
      out += text[stop] ?? '';
      return stop + 1;
    };
    let i = 0;
    while (i < text.length) {
      const char = text[i]!;
      const two = text.slice(i, i + 2);
      if (two === '//' || two === '/*') {
        const end =
          two === '//' ? text.indexOf('\n', i) : text.indexOf('*/', i + 2);
        const stop = end < 0 ? text.length : two === '//' ? end : end + 2;
        out += blank(text.slice(i, stop));
        i = stop;
      } else if (char === "'" || char === '"') {
        let stop = i + 1;
        while (
          stop < text.length &&
          text[stop] !== char &&
          text[stop] !== '\n'
        ) {
          stop += text[stop] === '\\' ? 2 : 1;
        }
        stop = Math.min(stop + 1, text.length);
        out += blank(text.slice(i, stop));
        i = stop;
      } else if (char === '`') {
        out += char;
        i = template(i + 1);
      } else if (
        char === '}' &&
        expressions[expressions.length - 1] === depth - 1
      ) {
        expressions.pop();
        depth -= 1;
        out += char;
        i = template(i + 1);
      } else {
        depth += char === '{' ? 1 : char === '}' ? -1 : 0;
        out += char;
        i += 1;
      }
    }
    return out;
  }

  /** The text as a regular-expression source that matches it literally. */
  function escape(text: string): string {
    return text.replace(/[$.*+?^()[\]{}|\\]/g, '\\$&');
  }

  /**
   * What one file breaks of the rule: every use of `useHostServices` (under its own name, the local name an import
   * gives it, or as `<ns>.useHostServices` for the name of a namespace import) is `const {…} = hook()` naming only
   * services the library reads. Returns the names it reads too.
   */
  function checkReads(text: string): {names: string[]; problems: string[]} {
    const code = stripSource(text);
    // Each way the file reaches the hook: its label in a problem and the pattern that finds it.
    const hooks = new Map([
      ['useHostServices', '(?<![\\w$])useHostServices(?![\\w$])'],
    ]);
    for (const [, specifiers] of code.matchAll(
      /\bimport\b[^;{]*\{([^}]*)\}/g,
    )) {
      for (const specifier of specifiers!.split(',')) {
        const alias = /^\s*useHostServices\s+as\s+([\w$]+)\s*$/.exec(specifier);
        if (alias) {
          hooks.set(alias[1]!, `(?<![\\w$])${escape(alias[1]!)}(?![\\w$])`);
        }
      }
    }
    // A namespace import of any module (the hook's own, or an entry that re-exports it) reaches the hook as a member.
    // These come first, so the bare name's count below does not take their uses again.
    const namespaces = new Map<string, string>();
    for (const [, name] of code.matchAll(
      /\bimport\s+(?:[\w$]+\s*,\s*)?\*\s*as\s+([\w$]+)/g,
    )) {
      namespaces.set(
        `${name!}.useHostServices`,
        `(?<![\\w$.])${escape(name!)}\\s*\\.\\s*useHostServices(?![\\w$])`,
      );
    }
    // Import and re-export lists name the hook without using it.
    let body = code.replace(/\b(?:import|export)\b[^;{}]*\{[^}]*\}/g, '');
    const names: string[] = [];
    const problems: string[] = [];
    for (const [hook, pattern] of [...namespaces, ...hooks]) {
      const uses = body.match(new RegExp(pattern, 'g'));
      const reads = [
        ...body.matchAll(
          new RegExp(
            `const\\s*\\{([^}]*)\\}\\s*=\\s*${pattern}\\s*\\(\\s*\\)`,
            'g',
          ),
        ),
      ];
      if ((uses?.length ?? 0) !== reads.length) {
        problems.push(
          `${hook}: ${(uses?.length ?? 0) - reads.length} use(s) that are not const {…} = ${hook}()`,
        );
      }
      if (namespaces.has(hook)) {
        body = body.replace(new RegExp(pattern, 'g'), match =>
          match.replace(/./g, ' '),
        );
      }
      for (const read of reads) {
        for (const part of read[1]!.split(',')) {
          const service = part.split(/[:=]/)[0]!.trim();
          if (service === '') {
            continue;
          }
          names.push(service);
          if (!LIBRARY_READS.has(service)) {
            problems.push(`${hook}: reads ${service}`);
          }
        }
      }
    }
    return {names, problems};
  }

  it('reads only links and logger, each by name from useHostServices()', () => {
    const src = join(__dirname, '..');
    const found: string[] = [];
    const problems: {file: string; problems: string[]}[] = [];
    for (const file of sources(src)) {
      if (file === join(__dirname, 'hostServices.tsx')) {
        continue;
      }
      const result = checkReads(readFileSync(file, 'utf8'));
      found.push(...result.names);
      if (result.problems.length > 0) {
        problems.push({file: relative(src, file), problems: result.problems});
      }
    }
    expect(problems).toEqual([]);
    expect(new Set(found)).toEqual(LIBRARY_READS);
  });

  it('ignores a mention of the hook in a comment, a string or a template text, but not in a template expression', () => {
    const fixture = [
      "import {useHostServices} from '../platform/hostServices';",
      '// Call useHostServices() and read analytics.',
      '/* const {analytics} = useHostServices(); */',
      "const hint = 'useHostServices().flags';",
      'const note = `const {share} = useHostServices()`;',
      'function Link() {',
      '  const {links} = useHostServices();',
      '  return links;',
      '}',
    ].join('\n');
    expect(checkReads(fixture)).toEqual({names: ['links'], problems: []});
    expect(
      checkReads(
        `${fixture}\nconst label = \`\${useHostServices().flags.getString('x', '')}\`;`,
      ).problems,
    ).toEqual([
      'useHostServices: 1 use(s) that are not const {…} = useHostServices()',
    ]);
  });

  it('follows the hook under an import alias', () => {
    const aliased = [
      "import {type HostLogger, useHostServices as useHost} from '../platform/hostServices';",
      'function Track() {',
      '  const {analytics} = useHost();',
      '  const services = useHost();',
      '  return [analytics, services.flags];',
      '}',
    ].join('\n');
    expect(checkReads(aliased)).toEqual({
      names: ['analytics'],
      problems: [
        'useHost: 1 use(s) that are not const {…} = useHost()',
        'useHost: reads analytics',
      ],
    });
  });

  it('follows the hook through a namespace import', () => {
    const namespaced = [
      "import * as hs from '../platform/hostServices';",
      "import Platform, * as platform from '../platform';",
      'function Share() {',
      '  const {links} = hs.useHostServices();',
      '  const {analytics} = hs.useHostServices();',
      '  const share = hs.useHostServices().share;',
      '  const flags = platform',
      '    .useHostServices().flags;',
      '  return [links, analytics, share, flags, Platform];',
      '}',
    ].join('\n');
    expect(checkReads(namespaced)).toEqual({
      names: ['links', 'analytics'],
      problems: [
        'hs.useHostServices: 1 use(s) that are not const {…} = hs.useHostServices()',
        'hs.useHostServices: reads analytics',
        'platform.useHostServices: 1 use(s) that are not const {…} = platform.useHostServices()',
      ],
    });
  });
});
