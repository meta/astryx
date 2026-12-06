// Copyright (c) Meta Platforms, Inc. and affiliates.

import {RuleTester} from 'eslint';
import tsParser from '@typescript-eslint/parser';
import {describe, it} from 'vitest';
import rule from './no-raw-length.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: {parser: tsParser, ecmaVersion: 2022, sourceType: 'module'},
});

const FILE = 'packages/core/src/DropdownMenu/menuRowSize.stylex.ts';

tester.run('no-raw-length', rule, {
  valid: [
    {
      code: "stylex.create({a: {height: sizeVars['--size-sm']}})",
      filename: FILE,
    },
    {
      code: "stylex.create({a: {borderWidth: '1px', margin: 0}})",
      filename: FILE,
    },
    {code: "stylex.create({a: {marginBlock: '0px'}})", filename: FILE},
    {
      code: 'stylex.create({a: {lineHeight: 1.5, opacity: 0.5}})',
      filename: FILE,
    },
    {code: "const C = stylex.defineConsts({row: '24px'});", filename: FILE},
    {code: "const COMPACT = '448px';", filename: FILE},
    {
      code: "stylex.create({a: {height: '20px'}})",
      filename: 'packages/core/src/theme/tokens.stylex.ts',
    },
    {
      code: "stylex.create({a: {height: '20px'}})",
      filename: 'packages/core/src/Button/Button.stories.tsx',
    },
    {
      code: "stylex.create({a: {height: '20px'}})",
      filename: FILE,
      options: [{root: '', baseline: {[FILE]: ['20px']}}],
    },
  ],
  invalid: [
    {
      code: "stylex.create({sm: {marginBlock: 'min(0px, calc((1lh - 20px) / 2))'}})",
      filename: FILE,
      errors: [{messageId: 'rawLength', data: {entry: '20px'}}],
    },
    {
      code: "stylex.create({tiny: {height: '1.25rem'}})",
      filename: FILE,
      errors: [{messageId: 'rawLength', data: {entry: '1.25rem'}}],
    },
    {
      code: 'stylex.create({a: {width: 24}})',
      filename: FILE,
      errors: [{messageId: 'rawLength', data: {entry: '24'}}],
    },
    {
      code: 'stylex.create({a: {padding: `calc(${x} + 6px)`}})',
      filename: FILE,
      errors: [{messageId: 'rawLength', data: {entry: '6px'}}],
    },
    {
      code: "stylex.create({a: {height: '20px', width: '20px'}})",
      filename: FILE,
      options: [{root: '', baseline: {[FILE]: ['20px']}}],
      errors: [{messageId: 'rawLength', data: {entry: '20px'}}],
    },
  ],
});
