// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Every CADisplayLink the iOS platform code makes goes through the frame-rate policy (ios/AstryxDisplayLinkPolicy.h):
 * `AstryxDisplayLinkApplyPolicy(link, phase)` right after the link is made, and no owner sets
 * `preferredFrameRateRange` itself. A display link with no range is held to 60 Hz on iPhone, so platform motion would
 * run at half the rate of the system transitions beside it; the policy also caps every link under Low Power Mode and
 * re-applies itself when the power state changes, which an ad-hoc range would miss. The core README's "Frame rate of
 * platform-driven motion (iOS)" is the rule in prose.
 */
import fs from 'fs';
import path from 'path';

const IOS = path.resolve(__dirname, '../../ios');
const POLICY_FILE = 'AstryxDisplayLinkPolicy.mm';
/** A display link is made: `[CADisplayLink displayLinkWithTarget:…]`, `[CADisplayLink alloc]`, or a screen's / view's `displayLinkWithTarget:`. */
const CONSTRUCTION =
  /\[\s*CADisplayLink\s+(displayLinkWithTarget|alloc)\b|\bdisplayLinkWithTarget:/;
const APPLY = /\bAstryxDisplayLinkApplyPolicy\s*\(/;
const AD_HOC_RANGE =
  /\.preferredFrameRateRange\s*=|setPreferredFrameRateRange:/;
/** The policy call must follow the construction within this many lines (a comment line between is fine). */
const WINDOW = 4;

function walk(dir: string, out: string[]): void {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (
      entry.name.startsWith('.') ||
      entry.name === 'Tests' ||
      entry.name === 'tests'
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (/\.(mm?|swift)$/.test(entry.name)) {
      out.push(full);
    }
  }
}

/** The source lines, comments blanked (a line comment to its end, a block comment whole), so a commented-out call is not a call. */
function codeLines(text: string): string[] {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, block => block.replace(/[^\n]/g, ' '))
    .split('\n')
    .map(line => line.replace(/\/\/.*$/, ''));
}

type Finding = {file: string; line: number; problem: string};

/** Display-link constructions without the policy call right after them, and ad-hoc frame-rate ranges, in `files` (path → text). */
function displayLinkFindings(files: ReadonlyMap<string, string>): Finding[] {
  const findings: Finding[] = [];
  for (const [file, text] of files) {
    const name = path.basename(file);
    const lines = codeLines(text);
    lines.forEach((line, i) => {
      if (name !== POLICY_FILE && AD_HOC_RANGE.test(line)) {
        findings.push({
          file,
          line: i + 1,
          problem:
            'sets preferredFrameRateRange itself (call AstryxDisplayLinkApplyPolicy instead)',
        });
      }
      if (!CONSTRUCTION.test(line)) {
        return;
      }
      const following = lines.slice(i, i + 1 + WINDOW).join('\n');
      if (!APPLY.test(following)) {
        findings.push({
          file,
          line: i + 1,
          problem: `makes a CADisplayLink without AstryxDisplayLinkApplyPolicy(link, phase) within ${WINDOW} lines`,
        });
      }
    });
  }
  return findings;
}

function relative(findings: Finding[]): string[] {
  return findings
    .map(f => `${path.relative(IOS, f.file)}:${f.line} ${f.problem}`)
    .sort();
}

describe('display-link frame-rate policy (iOS)', () => {
  const files = new Map<string, string>();
  beforeAll(() => {
    const paths: string[] = [];
    walk(IOS, paths);
    for (const p of paths) {
      files.set(p, fs.readFileSync(p, 'utf8'));
    }
  });

  it('every CADisplayLink under platform/ios is made through AstryxDisplayLinkApplyPolicy, and none sets its own range', () => {
    expect(fs.existsSync(path.join(IOS, POLICY_FILE))).toBe(true);
    expect(relative(displayLinkFindings(files))).toEqual([]);
  });

  it('the scan sees the display links it guards (not vacuous)', () => {
    const constructions = [...files]
      .filter(([, text]) =>
        codeLines(text).some(line => CONSTRUCTION.test(line)),
      )
      .map(([file]) => path.relative(IOS, file))
      .sort();
    // The spring driver behind the gesture primitives' settles and the drop zone's auto-scroll, at least.
    expect(constructions).toEqual(
      expect.arrayContaining([
        'controls/AstryxSpringDriver.mm',
        'dragdrop/AstryxDropZoneSurfaceView.mm',
      ]),
    );
  });

  it('finds a bare construction, a late policy call and an ad-hoc range (the check is not vacuous)', () => {
    const bare =
      '- (void)start\n{\n  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];\n  [_link addToRunLoop:NSRunLoop.mainRunLoop forMode:NSRunLoopCommonModes];\n}\n';
    const late =
      '- (void)start\n{\n  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];\n  a();\n  b();\n  c();\n  d();\n  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);\n}\n';
    const adHoc =
      '  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];\n  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseAnimating);\n  if (@available(iOS 15.0, *)) _link.preferredFrameRateRange = CAFrameRateRangeMake(60, 120, 120);\n';
    const good =
      '  _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];\n  // A finger drives it.\n  AstryxDisplayLinkApplyPolicy(_link, AstryxDisplayLinkPhaseInteracting);\n';
    const commented =
      '  // _link = [CADisplayLink displayLinkWithTarget:self selector:@selector(tick:)];\n  /* [CADisplayLink alloc] */\n';
    expect(
      displayLinkFindings(new Map([['/p/ios/a/Bare.mm', bare]])),
    ).toHaveLength(1);
    expect(
      displayLinkFindings(new Map([['/p/ios/a/Late.mm', late]])),
    ).toHaveLength(1);
    expect(
      displayLinkFindings(new Map([['/p/ios/a/AdHoc.mm', adHoc]])),
    ).toHaveLength(1);
    expect(displayLinkFindings(new Map([['/p/ios/a/Good.mm', good]]))).toEqual(
      [],
    );
    expect(
      displayLinkFindings(new Map([['/p/ios/a/Commented.mm', commented]])),
    ).toEqual([]);
    // The policy's own file may set the range.
    expect(
      displayLinkFindings(
        new Map([
          [
            `/p/ios/${POLICY_FILE}`,
            '  link.preferredFrameRateRange = CAFrameRateRangeMake(a, b, c);\n',
          ],
        ]),
      ),
    ).toEqual([]);
  });
});
