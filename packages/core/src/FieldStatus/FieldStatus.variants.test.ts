// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file FieldStatus.variants.test.ts
 * @input The TypeScript language service and FieldStatus.tsx
 * @output Verifies the type checker rejects a direct `variant="tooltip"` and
 *   accepts the supported variants and the Field-family `tooltip` placement
 * @position Static type evidence for `component:FieldStatus` FR7
 */

import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {describe, expect, it} from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_ROOT = path.resolve(__dirname, '../..');
const FIXTURE = path.join(__dirname, '__variants_fixture__.tsx');

const SOURCE = `
import {FieldStatus} from './FieldStatus';
import type {FieldStatusVariant} from './FieldStatus';
import {TextInput} from '../TextInput/TextInput';

declare const someVariant: FieldStatusVariant;

export const direct = <FieldStatus type="error" message="m" variant="tooltip" />;
export const attached = <FieldStatus type="error" message="m" variant="attached" />;
export const detached = <FieldStatus type="error" message="m" variant="detached" />;
export const typed = <FieldStatus type="error" message="m" variant={someVariant} />;
export const field = (
  <TextInput label="Name" value="" onChange={() => {}} status={{type: 'error', message: 'm'}} statusVariant="tooltip" />
);
`;

function fixtureDiagnostics(): {
  errorLines: number[];
  deprecatedLines: number[];
} {
  const configPath = path.join(CORE_ROOT, 'tsconfig.json');
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    CORE_ROOT,
    undefined,
    configPath,
  );
  const files = new Map([[FIXTURE, SOURCE]]);
  const host: ts.LanguageServiceHost = {
    getScriptFileNames: () => [FIXTURE],
    getScriptVersion: () => '1',
    getScriptSnapshot: name => {
      const text = files.get(name) ?? ts.sys.readFile(name);
      return text == null ? undefined : ts.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => CORE_ROOT,
    getCompilationSettings: () => ({...parsed.options, noEmit: true}),
    getDefaultLibFileName: options => ts.getDefaultLibFilePath(options),
    fileExists: name => files.has(name) || ts.sys.fileExists(name),
    readFile: name => files.get(name) ?? ts.sys.readFile(name),
    readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists,
    getDirectories: ts.sys.getDirectories,
  };
  const service = ts.createLanguageService(host);
  const source = service.getProgram()!.getSourceFile(FIXTURE)!;
  const lineOfDiagnostic = (diagnostic: ts.Diagnostic) =>
    source.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line;
  return {
    errorLines: service.getSemanticDiagnostics(FIXTURE).map(lineOfDiagnostic),
    deprecatedLines: service
      .getSuggestionDiagnostics(FIXTURE)
      .filter(d => d.reportsDeprecated)
      .map(lineOfDiagnostic),
  };
}

function lineOf(name: string): number {
  return SOURCE.split('\n').findIndex(line => line.includes(`const ${name} =`));
}

describe('FieldStatus variant types (component:FieldStatus FR7)', () => {
  it('rejects a direct variant="tooltip" and accepts the supported variants and the field placement', () => {
    const {errorLines, deprecatedLines} = fixtureDiagnostics();
    expect(errorLines).toEqual([lineOf('direct')]);
    expect(deprecatedLines).toEqual([]);
  }, 120_000);
});
