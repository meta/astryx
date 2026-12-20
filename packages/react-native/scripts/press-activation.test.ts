// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Guard for iOS assistive activation (src/platform/Pressable.tsx): the library Pressable answers VoiceOver's double-tap
 * and Full Keyboard Access's Space with `onPress` and an event that has no touch position, so a library Pressable whose
 * inline `onPress` takes its event (it reads a position) must answer the activation itself with `onAccessibilityTap`.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

describe('iOS assistive activation', () => {
  it('guard: every library Pressable whose onPress reads its event names its own onAccessibilityTap', () => {
    const root = path.join(__dirname, '..', 'src');
    const missing: string[] = [];
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir).flatMap(name => {
        const full = path.join(dir, name);
        if (fs.statSync(full).isDirectory()) {
          return walk(full);
        }
        return /\.tsx$/.test(name) &&
          !/\.(test|examples|typecheck)\./.test(name)
          ? [full]
          : [];
      });
    for (const file of walk(root)) {
      const text = fs.readFileSync(file, 'utf8');
      if (!text.includes('Pressable')) {
        continue;
      }
      const source = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      const visit = (node: ts.Node): void => {
        if (
          (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
          /Pressable$/.test(node.tagName.getText(source))
        ) {
          const attributes = node.attributes.properties;
          const onPress = attributes.find(
            attribute =>
              ts.isJsxAttribute(attribute) &&
              attribute.name.getText(source) === 'onPress',
          );
          const handler =
            onPress !== undefined &&
            ts.isJsxAttribute(onPress) &&
            onPress.initializer !== undefined &&
            ts.isJsxExpression(onPress.initializer)
              ? onPress.initializer.expression
              : undefined;
          const readsEvent =
            handler !== undefined &&
            (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler)) &&
            handler.parameters.length > 0;
          const namesTap = attributes.some(attribute =>
            attribute.getText(source).includes('onAccessibilityTap'),
          );
          if (readsEvent && !namesTap) {
            const {line} = source.getLineAndCharacterOfPosition(
              node.getStart(),
            );
            missing.push(`${path.relative(root, file)}:${line + 1}`);
          }
        }
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expect(missing).toEqual([]);
  });
});
