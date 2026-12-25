// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web-parity gate (docs/parity/web-parity.md). `npm run parity` regenerates the doc (PARITY_WRITE=1);
 * `npm run parity:check` (in `verify`) fails when a row is an unreviewed mismatch, a core component folder that draws
 * resting visuals has no entry and no UNAUDITED reason, or the doc is stale.
 */
import fs from 'fs';
import path from 'path';
import {buildReport, describeMismatches, DOC_PATH, renderDoc} from './report';
import {readRnStyles} from './rnStyles';

// Some rows read core's vendored copies (upstream/) and the report lives at the repository root (docs/parity); a
// checkout without them (the open repository reads Core from its workspace) skips the audit.
const HAS_PARITY_INPUTS =
  fs.existsSync(path.resolve(__dirname, '../../upstream/core/src')) &&
  fs.existsSync(path.dirname(DOC_PATH));

(HAS_PARITY_INPUTS ? describe : describe.skip)('web parity', () => {
  const index = HAS_PARITY_INPUTS
    ? readRnStyles()
    : (null as unknown as ReturnType<typeof readRnStyles>);
  const report = HAS_PARITY_INPUTS
    ? buildReport(index)
    : (null as unknown as ReturnType<typeof buildReport>);
  // Debugging aid for map authors: PARITY_DUMP=<file> writes every decoded React Native style leaf.
  if (HAS_PARITY_INPUTS && process.env.PARITY_DUMP) {
    fs.writeFileSync(
      process.env.PARITY_DUMP,
      JSON.stringify(Object.fromEntries(index.styles), null, 1),
    );
  }

  it('has no unreviewed mismatch', () => {
    expect(describeMismatches(report)).toEqual([]);
  });

  it('covers every core component folder that draws resting visuals', () => {
    expect(report.uncovered).toEqual([]);
  });

  it('keeps docs/parity/web-parity.md current', () => {
    const doc = renderDoc(report);
    if (process.env.PARITY_WRITE === '1') {
      fs.mkdirSync(path.dirname(DOC_PATH), {recursive: true});
      fs.writeFileSync(DOC_PATH, doc);
    }
    const current = fs.existsSync(DOC_PATH)
      ? fs.readFileSync(DOC_PATH, 'utf8')
      : '';
    expect(
      current === doc
        ? 'current'
        : 'stale: run `npm run parity` in packages/react-native',
    ).toBe('current');
  });
});
