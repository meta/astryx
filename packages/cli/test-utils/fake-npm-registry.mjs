// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A package registry on this computer for tests that run npm: it
 *   serves the packages a test gives it, and answers 404 for any other name,
 *   so a test that installs a package never reaches the network.
 * @input `startFakeRegistry(packages)`: each package's name, version and files.
 * @output `{url, stop}`. The registry runs in a process of its own, so a test
 *   may wait for npm with spawnSync.
 * @position test-utils — used by the render tests of fetched packages.
 */

import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import * as http from 'node:http';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

/**
 * @typedef {{name: string, version: string, files: Record<string, string>}} FakePackage
 */

/**
 * One ustar header block.
 * @param {string} name
 * @param {number} size
 * @returns {Buffer}
 */
function tarHeader(name, size) {
  const block = Buffer.alloc(512);
  block.write(name, 0, 100, 'utf8');
  block.write('0000644\0', 100);
  block.write('0000000\0', 108);
  block.write('0000000\0', 116);
  block.write(`${size.toString(8).padStart(11, '0')}\0`, 124);
  block.write('00000000000\0', 136);
  block.write('        ', 148);
  block.write('0', 156);
  block.write('ustar\0', 257);
  block.write('00', 263);
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  return block;
}

/**
 * The gzipped tarball npm installs: every file under `package/`.
 * @param {Record<string, string>} files
 * @returns {Buffer}
 */
export function tarball(files) {
  /** @type {Buffer[]} */
  const parts = [];
  for (const [name, text] of Object.entries(files)) {
    const body = Buffer.from(text, 'utf8');
    parts.push(
      tarHeader(`package/${name}`, body.length),
      body,
      Buffer.alloc((512 - (body.length % 512)) % 512),
    );
  }
  parts.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(parts));
}

/**
 * Serve `packages` until the process ends; prints the port on its first line.
 * @param {FakePackage[]} packages
 */
function serve(packages) {
  /** @type {Map<string, {pkg: FakePackage, tgz: Buffer}>} */
  const byName = new Map(
    packages.map(pkg => [pkg.name, {pkg, tgz: tarball(pkg.files)}]),
  );
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent((req.url ?? '/').split('?')[0]).slice(1);
    const host = `http://${req.headers.host}`;
    const tgz = /^-\/(.+)\.tgz$/.exec(url);
    if (tgz) {
      const found = byName.get(tgz[1].replace('__', '/'));
      if (found) {
        res.writeHead(200, {'content-type': 'application/octet-stream'});
        res.end(found.tgz);
        return;
      }
    }
    const found = byName.get(url);
    if (!found) {
      res.writeHead(404, {'content-type': 'application/json'});
      res.end(JSON.stringify({error: 'Not found'}));
      return;
    }
    const {pkg, tgz: bytes} = found;
    const manifest = JSON.parse(pkg.files['package.json']);
    res.writeHead(200, {'content-type': 'application/json'});
    res.end(
      JSON.stringify({
        name: pkg.name,
        'dist-tags': {latest: pkg.version},
        versions: {
          [pkg.version]: {
            ...manifest,
            dist: {
              tarball: `${host}/-/${pkg.name.replace('/', '__')}.tgz`,
              shasum: createHash('sha1').update(bytes).digest('hex'),
              integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
            },
          },
        },
      }),
    );
  });
  server.listen(0, '127.0.0.1', () => {
    const address = /** @type {import('node:net').AddressInfo} */ (
      server.address()
    );
    process.stdout.write(`${address.port}\n`);
  });
}

/**
 * Start a registry serving `packages` in a process of its own.
 * @param {FakePackage[]} packages
 * @returns {Promise<{url: string, stop: () => void}>}
 */
export function startFakeRegistry(packages) {
  const child = spawn(
    process.execPath,
    [fileURLToPath(import.meta.url), JSON.stringify(packages)],
    {
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  );
  return new Promise((resolve, reject) => {
    let out = '';
    child.once('error', reject);
    child.once('exit', code =>
      reject(new Error(`the fake registry exited (${code})`)),
    );
    child.stdout.on('data', chunk => {
      out += chunk;
      const line = /^(\d+)\n/.exec(out);
      if (line)
        resolve({
          url: `http://127.0.0.1:${line[1]}/`,
          stop: () => child.kill(),
        });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  serve(JSON.parse(process.argv[2] ?? '[]'));
