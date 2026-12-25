// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Type check that a `useState` setter can be `onChange`
 * @input Compiles a small consumer file against the TransferList and
 *   TransferListSelector sources: the three documented `useState` examples
 * @output Asserts the consumer file has no type errors
 * @position Testing; `useState(['name'])` gives a mutable `string[]` setter,
 *   and it type-checks as `onChange` only while the callbacks hand a mutable
 *   array, as MultiSelector, CheckboxList and Tokenizer do
 *
 * SYNC: When the documented `useState` examples in TransferList.doc.mjs or
 * TransferListSelector.doc.mjs change, update this fixture to match.
 */

import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import ts from 'typescript';
import {describe, expect, it} from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '..', '..');
const ROOT_CONFIG = path.resolve(SRC, '..', '..', '..', 'tsconfig.json');
const FIXTURE = path.join(HERE, 'onChangeStateSetter.fixture.tsx');
const SRC_POSIX = SRC.split(path.sep).join('/');

const FIXTURE_SOURCE = `
import {useState} from 'react';
import {Button} from '${SRC_POSIX}/Button/Button';
import {ComplexSelector} from '${SRC_POSIX}/ComplexSelector/ComplexSelector';
import {TransferList} from '${SRC_POSIX}/TransferList/TransferList';
import {TransferListSelector} from '${SRC_POSIX}/TransferList/TransferListSelector';

const fieldOptions = [
  {value: 'name', label: 'Name'},
  {value: 'status', label: 'Status'},
  {value: 'owner', label: 'Owner'},
];

export function ImmediateSelector() {
  const [fields, setFields] = useState(['name', 'status']);
  return (
    <TransferListSelector
      label="Visible fields"
      options={fieldOptions}
      value={fields}
      onChange={setFields}
    />
  );
}

export function StagedSelector() {
  const [fields, setFields] = useState(['name', 'status']);
  return (
    <TransferListSelector
      label="Visible fields"
      options={fieldOptions}
      value={fields}
      onChange={setFields}
      changeAction={async next => {
        setFields(next);
      }}
      commitBehavior="staged"
    />
  );
}

export function SavedViews() {
  const [applied, setApplied] = useState(['name', 'status', 'owner']);
  const [draft, setDraft] = useState(applied);
  return (
    <ComplexSelector
      label="View options"
      triggerLabel="View options"
      value={applied}
      onChange={setApplied}>
      {(_appliedValue, commit, close) => (
        <>
          <TransferList
            label="Visible fields"
            options={fieldOptions}
            value={draft}
            onChange={setDraft}
          />
          <Button label="Cancel" onClick={close} />
          <Button
            label="Apply"
            onClick={() => {
              commit(draft);
              close();
            }}
          />
        </>
      )}
    </ComplexSelector>
  );
}
`;

describe('onChange takes a useState setter', () => {
  it('compiles the documented useState examples', () => {
    const config = ts.readConfigFile(ROOT_CONFIG, ts.sys.readFile);
    const parsed = ts.parseJsonConfigFileContent(
      config.config,
      ts.sys,
      path.dirname(ROOT_CONFIG),
    );
    const options: ts.CompilerOptions = {
      ...parsed.options,
      noEmit: true,
      skipLibCheck: true,
    };
    const host = ts.createCompilerHost(options);
    const original = host.getSourceFile.bind(host);
    host.getSourceFile = (fileName, languageVersion, ...rest) =>
      path.resolve(fileName) === FIXTURE
        ? ts.createSourceFile(fileName, FIXTURE_SOURCE, languageVersion, true)
        : original(fileName, languageVersion, ...rest);
    const readFile = host.readFile.bind(host);
    host.readFile = fileName =>
      path.resolve(fileName) === FIXTURE ? FIXTURE_SOURCE : readFile(fileName);
    const fileExists = host.fileExists.bind(host);
    host.fileExists = fileName =>
      path.resolve(fileName) === FIXTURE || fileExists(fileName);

    const program = ts.createProgram([FIXTURE], options, host);
    const diagnostics = ts
      .getPreEmitDiagnostics(program, program.getSourceFile(FIXTURE))
      .map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n'));

    expect(diagnostics).toEqual([]);
  }, 120_000);
});
