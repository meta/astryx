// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheet.types.test.ts
 * @input The TypeScript language service, the package root, the BottomSheet
 *   entry point and BottomSheet.tsx
 * @output Verifies the type checker rejects `BottomSheetSwitcher`,
 *   `BottomSheetSwitcherProps` and BottomSheet's `sheetId` from the package
 *   root and the `BottomSheet` entry point, rejects a BottomSheet without
 *   `isOpen` and `onOpenChange`, and accepts one standalone sheet per step
 * @position Static type evidence for the removal of the switcher surface
 */

import path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {describe, expect, it} from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CORE_ROOT = path.resolve(__dirname, '../..');
const FIXTURE = path.join(__dirname, '__types_fixture__.tsx');

const SOURCE = `
import * as Root from '../index';
import * as Entry from './index';
import {BottomSheet} from './BottomSheet';

declare const step: 'details' | 'confirm' | null;

export const rootSwitcher = Root.BottomSheetSwitcher;
export const entrySwitcher = Entry.BottomSheetSwitcher;
export type RootSwitcherProps = Root.BottomSheetSwitcherProps;
export type EntrySwitcherProps = Entry.BottomSheetSwitcherProps;
export const sheetId = <BottomSheet isOpen onOpenChange={() => {}} label="Step" sheetId="details">x</BottomSheet>;
export const noOpenState = <BottomSheet label="Step">x</BottomSheet>;
export const details = <BottomSheet isOpen={step === 'details'} onOpenChange={() => {}} label="Details">x</BottomSheet>;
export const confirm = <Root.BottomSheet isOpen={step === 'confirm'} onOpenChange={() => {}} hasScrim={false} label="Confirm">x</Root.BottomSheet>;
export const props: Entry.BottomSheetProps = {isOpen: false, onOpenChange: () => {}, label: 'Step', children: null};
`;

function errorLines(): number[] {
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
  const lines = service
    .getSemanticDiagnostics(FIXTURE)
    .map(d => source.getLineAndCharacterOfPosition(d.start ?? 0).line);
  return [...new Set(lines)].sort((a, b) => a - b);
}

function lineOf(name: string): number {
  return SOURCE.split('\n').findIndex(line =>
    new RegExp(`(const|type) ${name}\\b`).test(line),
  );
}

describe('BottomSheet public types', () => {
  it('rejects the switcher, its props type and sheetId, requires the open state, and accepts one standalone sheet per step', () => {
    expect(errorLines()).toEqual(
      [
        'rootSwitcher',
        'entrySwitcher',
        'RootSwitcherProps',
        'EntrySwitcherProps',
        'sheetId',
        'noOpenState',
      ].map(lineOf),
    );
  }, 120_000);
});
