// Copyright (c) Meta Platforms, Inc. and affiliates.

import {execFile} from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {describe, expect, it} from 'vitest';
import {
  formatSummaryMarkdown,
  framesOf,
  sanitizeLabel,
  selectStoryIds,
  summarizeFrames,
} from './bottom-sheet-safari-check.mjs';

const execFileAsync = promisify(execFile);

describe('bottom-sheet-safari-check helpers', () => {
  it('sanitizes branch names and unsafe path characters into flat file labels', () => {
    expect(sanitizeLabel('feat/bottom-sheet:stacking*test')).toBe(
      'feat-bottom-sheet-stacking-test',
    );
    expect(sanitizeLabel('///   ///')).toBe('run');
  });

  it('selects story IDs with replace-to-switcher fallback and null for absent stories', () => {
    const partial = selectStoryIds([
      'core-bottomsheet--no-scrim',
      'core-bottomsheetswitcher--hug-content',
    ]);
    expect(partial).toEqual({
      noScrimLone: 'core-bottomsheet--no-scrim',
      flowHug: 'core-bottomsheetswitcher--hug-content',
      flowNoScrim: null,
      nonModalOverPage: null,
      ordersDrillIn: null,
      deepLink: null,
    });
  });

  it('summarizes sampled frames and unwraps {frames, outcome} payloads', () => {
    const sampled = {
      outcome: 'back-clicked',
      frames: [
        {dim: 0.5, backdrops: [['a', 1]], active: 'button on page'},
        {dim: 0.5, backdrops: [['a', 1]], active: 'button in Notification frequency'},
      ],
    };
    expect(framesOf(sampled)).toHaveLength(2);
    expect(summarizeFrames(sampled)).toEqual({
      frames: 2,
      dimMin: 0.5,
      dimMax: 0.5,
      openDialogsMax: 1,
      activeFirst: 'button on page',
      activeLast: 'button in Notification frequency',
      settled: sampled.frames[1],
    });
    expect(summarizeFrames({error: 'boom'})).toEqual({error: 'boom'});
  });

  it('formats Markdown summary escaping pipe characters in notes', () => {
    const md = formatSummaryMarkdown({
      label: 'test-run',
      baseUrl: 'http://localhost:6006',
      capabilities: {browserName: 'Safari', browserVersion: '18.0', platformName: 'macOS'},
      window: {requested: '390x844'},
      storiesUsed: {noScrimLone: null},
      checks: {
        'sample check': {status: 'fail', note: 'left | right'},
      },
    });
    expect(md).toContain('# Safari check — test-run');
    expect(md).toContain('| sample check | fail | left / right |');
  });

  it('exits 1 without creating output files when index.json cannot be read', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'safari-check-'));
    const outDir = path.join(tmpDir, 'nested-out');
    const server = http.createServer((req, res) => {
      if (req.url === '/session' && req.method === 'POST') {
        res.writeHead(200, {'content-type': 'application/json'});
        res.end(
          JSON.stringify({
            value: {
              sessionId: 'sess-1',
              capabilities: {browserName: 'Safari', browserVersion: '18.0', platformName: 'macOS'},
            },
          }),
        );
        return;
      }
      if (req.url === '/session/sess-1/window/rect' && req.method === 'POST') {
        res.writeHead(200, {'content-type': 'application/json'});
        res.end(JSON.stringify({value: null}));
        return;
      }
      if (req.url === '/session/sess-1/window/rect' && req.method === 'GET') {
        res.writeHead(200, {'content-type': 'application/json'});
        res.end(JSON.stringify({value: {x: 0, y: 0, width: 390, height: 844}}));
        return;
      }
      if (req.url === '/session/sess-1/execute/sync' && req.method === 'POST') {
        res.writeHead(200, {'content-type': 'application/json'});
        res.end(JSON.stringify({value: {w: 390, h: 844}}));
        return;
      }
      if (req.url === '/session/sess-1' && req.method === 'DELETE') {
        res.writeHead(200, {'content-type': 'application/json'});
        res.end(JSON.stringify({value: null}));
        return;
      }
      res.writeHead(404, {'content-type': 'application/json'});
      res.end(JSON.stringify({error: 'not found'}));
    });

    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}`;

    try {
      let exitCode = 0;
      try {
        await execFileAsync(process.execPath, [
          'internal/scripts/bottom-sheet-safari-check.mjs',
          base,
          'bad-url',
          outDir,
          base,
        ]);
      } catch (err) {
        exitCode = err.code;
      }
      expect(exitCode).toBe(1);
      expect(fs.existsSync(outDir)).toBe(false);
    } finally {
      server.close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });
});
