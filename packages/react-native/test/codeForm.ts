// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Generated TypeScript read as code, not as text, for tests whose subject is a generator's output: the generators format
 * what they write with the settings Prettier finds (scripts/prettier.mjs), so a test that names exact lines would depend
 * on those settings. These read a text the way scripts/same-code.mjs does: the contracts' normalised tokens
 * (platform/contracts/normalize.mjs: quoting, spacing, wrapping, trailing separators and optional parentheses do not
 * count) and, for the whole-file form, its comments in order.
 *
 *   codeForms(texts)               each text's whole code form (tokens, then comments)
 *   tokenForms(texts)              each text's normalised tokens
 *   missingCode(text, snippets)    the snippets whose tokens do not appear in the text's tokens ([] when all do)
 */
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {pathToFileURL} from 'url';

const SAME_CODE = path.resolve(__dirname, '../scripts/same-code.mjs');
const NORMALIZE = path.resolve(
  __dirname,
  '../platform/contracts/normalize.mjs',
);

/** The two forms of each text, computed in one child process (the normaliser is an ES module). */
function forms(texts: string[]): Array<{code: string; tokens: string}> {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-code-form-'));
  try {
    const input = path.join(scratch, 'in.json');
    fs.writeFileSync(input, JSON.stringify(texts));
    const script = [
      "import fs from 'node:fs';",
      `import {codeForm} from ${JSON.stringify(pathToFileURL(SAME_CODE).href)};`,
      `import {normalizeSpecSource} from ${JSON.stringify(pathToFileURL(NORMALIZE).href)};`,
      'const texts = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));',
      'process.stdout.write(JSON.stringify(texts.map(text => ({code: codeForm(text), tokens: normalizeSpecSource(text)}))));',
    ].join('\n');
    return JSON.parse(
      execFileSync(
        process.execPath,
        ['--input-type=module', '-e', script, input],
        {encoding: 'utf8', maxBuffer: 256 * 1024 * 1024},
      ),
    );
  } finally {
    fs.rmSync(scratch, {recursive: true, force: true});
  }
}

/** Each text's whole code form: normalised tokens, then its comments. Two texts are the same code when these are equal. */
export function codeForms(texts: string[]): string[] {
  return forms(texts).map(form => form.code);
}

/** Each text's normalised tokens (comments dropped). */
export function tokenForms(texts: string[]): string[] {
  return forms(texts).map(form => form.tokens);
}

/**
 * The snippets of code whose normalised tokens are not part of `text`'s (in order of the list); [] when every one is
 * there. A snippet that ends its statement or member (`;`) must end one in the text too (the next token is a separator,
 * a closing bracket or the end), so `icon?: IconName;` is not found in `icon?: IconName | Element;`. A snippet with no
 * tokens (a comment alone) is refused: it would be found anywhere, so read comments as text.
 */
export function missingCode(text: string, snippets: string[]): string[] {
  const [whole, ...parts] = tokenForms([text, ...snippets]);
  return snippets.filter((snippet, index) => {
    const part = parts[index]!;
    if (part === '') {
      throw new Error(
        `missingCode: ${JSON.stringify(snippet)} has no code tokens (compare a comment as text)`,
      );
    }
    const ends = /;\s*$/.test(snippet);
    for (
      let at = whole!.indexOf(part);
      at >= 0;
      at = whole!.indexOf(part, at + 1)
    ) {
      const next = whole![at + part.length];
      if (!ends || next === undefined || ';})]>'.includes(next)) {
        return false;
      }
    }
    return true;
  });
}
