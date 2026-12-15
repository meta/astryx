// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scrollEdgeFade.source-build.test.mjs
 * @input Uses Babel, a computed-key-lowering plugin, the StyleX compiler, and
 *   the scrollEdgeFade source
 * @output Verifies the scroll-edge fade styles compile after a consumer's
 *   Babel pipeline, to the same CSS that the package pipeline makes
 * @position Regression test for scrollEdgeFade source-build compatibility
 *
 * An app that compiles Core source with its own Babel config can apply
 * `next/babel` before StyleX evaluates `stylex.create`. For older browser
 * targets, that preset lowers a computed object key to a `defineProperty`
 * helper call. StyleX cannot evaluate the call, so a style object that a
 * module-level constant builds with a computed key fails with "Referenced
 * constant is not defined". This plugin does only that lowering.
 */

import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {transformAsync} from '@babel/core';
import stylexBabelPlugin from '@stylexjs/babel-plugin';
import {describe, expect, it} from 'vitest';
import stylexResolution from '../../../../scripts/stylex-module-resolution.cjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.join(__dirname, 'scrollEdgeFade.ts');
// Core declares the presets, so they resolve from here, not from the folder
// the tests run in.
const require = createRequire(import.meta.url);

// The output shape of `next/babel`'s computed-properties transform with its
// runtime helpers: `{a: 1, [k]: v}` becomes `_defineProperty({a: 1}, k, v)`,
// with `_defineProperty` imported from `@babel/runtime`.
/** Imports the runtime helper once and returns its local name. */
function importDefineProperty(t, path) {
  const program = path.scope.getProgramParent();
  const local = program.generateUidIdentifier('defineProperty');
  program.path.unshiftContainer(
    'body',
    t.importDeclaration(
      [t.importDefaultSpecifier(local)],
      t.stringLiteral('@babel/runtime/helpers/defineProperty'),
    ),
  );
  return local;
}

const lowerComputedKeys = ({types: t}) => ({
  visitor: {
    ObjectExpression(object, state) {
      const {properties} = object.node;
      const first = properties.findIndex(property => property.computed);
      if (first === -1) {
        return;
      }
      const rest = properties.slice(first);
      if (rest.some(property => !t.isObjectProperty(property))) {
        return;
      }
      state.defineProperty ??= importDefineProperty(t, object);
      let lowered = t.objectExpression(properties.slice(0, first));
      for (const property of rest) {
        const key =
          property.computed || !t.isIdentifier(property.key)
            ? property.key
            : t.stringLiteral(property.key.name);
        lowered = t.callExpression(t.cloneNode(state.defineProperty), [
          lowered,
          key,
          property.value,
        ]);
      }
      object.replaceWith(lowered);
    },
  },
});

/**
 * Compiles the source and returns its CSS.
 * @param {{consumer: boolean}} options `consumer` adds the lowering plugin
 */
async function compiledCss({consumer}) {
  const result = await transformAsync(await fs.readFile(SOURCE, 'utf8'), {
    babelrc: false,
    configFile: false,
    filename: SOURCE,
    presets: [
      [
        require.resolve('@babel/preset-typescript'),
        {isTSX: true, allExtensions: true},
      ],
      [require.resolve('@babel/preset-react'), {runtime: 'automatic'}],
    ],
    plugins: [
      [
        stylexBabelPlugin,
        {
          dev: false,
          runtimeInjection: false,
          genConditionalClasses: true,
          treeshakeCompensation: true,
          unstable_moduleResolution: stylexResolution.stylexModuleResolution,
        },
      ],
      ...(consumer ? [lowerComputedKeys] : []),
    ],
  });
  return stylexBabelPlugin.processStylexRules(
    result?.metadata?.stylex ?? [],
    false,
  );
}

describe('scrollEdgeFade source-build compatibility', () => {
  it('compiles after a consumer preset lowers computed keys, to the same CSS', async () => {
    const packageCss = await compiledCss({consumer: false});
    expect(packageCss).toMatch(
      /@media \(pointer: coarse\)\{[^}]*\{mask-image:linear-gradient\(to right,/,
    );

    const consumerCss = await compiledCss({consumer: true});
    expect(consumerCss).toBe(packageCss);
  });
});
