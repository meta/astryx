// Copyright (c) Meta Platforms, Inc. and affiliates.

/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * @file Guards `theming.targets` against the real `themeProps()` call sites,
 *   and guards that each prop that selects painted styles reaches
 *   `themeProps()`.
 * @input Core/Lab component sources (*.tsx/*.ts), their `{Name}.doc.mjs`
 *   files, and the Lab promotion-candidate manifest.
 * @output Vitest failures naming each undocumented class / visual prop, and
 *   each painted prop axis that no `themeProps()` call passes, on the stable
 *   Core surface or a capability-participating Lab component; and each target
 *   that lands on another component's target and is not its own anatomy part
 *   (INV5), against stackedTargets.test.baseline.json. It follows these
 *   shapes within one file: a spread, `className`, a variable's initializer,
 *   a helper declared with `function`, and an imported component (named or
 *   aliased) whose own target is its kebab-case name (`ToggleButton`,
 *   `toggle-button`); a component declared with `function` whose top-level
 *   return is one element of another component composes that component's
 *   target. A helper is a function declared with `function` and a lowercase
 *   name. Names resolve as TypeScript scopes them, and a nested JSX element's
 *   targets stay its own. Outside it: a target placed through a hook-returned
 *   component, a forwarded prop or a later assignment; a component written as
 *   an arrow function, returning through a condition or returning a plain
 *   element; a component whose own target is not its kebab-case name; and a
 *   capitalised helper.
 * @position Sibling of derivedVarRegistry.test.ts, which already validates the
 *   OTHER fields of the same `theming` block (`vars`, `derived`). `targets` was
 *   the one field with no machine check, so it drifted — twice (#3652, #3680).
 *
 * `theming.targets` is the documented CSS surface of a component: the stable
 * `astryx-*` classes it renders and the visual props it reflects as data
 * attributes. It is hand-authored, while the truth lives in `themeProps()`
 * calls in the source. Nothing kept the two in agreement.
 *
 * Drift is not cosmetic. `targets` is what theme authors and codegen read to
 * learn which selectors exist; an undocumented class is an unthemeable element.
 *
 * Policy is SUBSET, not equality: every class rendered by `themeProps()` must be
 * documented, and every prop key passed to it must appear in that target's
 * `visualProps` or `states`. Docs may list MORE than the source passes —
 * components forward props they don't themselves reflect (Timestamp passes
 * `{format}` but documents `type`/`color`/`format`), and that is intentional.
 *
 * Lab is capability-based: a component participates when it already declares
 * `theming.targets` or enters the existing promotion-candidate manifest. Other
 * Lab components remain free to iterate with runtime hooks that are not yet a
 * documented public theming promise.
 */

import {describe, it, expect} from 'vitest';
import {readdirSync, readFileSync} from 'node:fs';
import {basename, join, relative} from 'node:path';
import ts from 'typescript';
import {stableClassName} from '../naming';

const CORE_SRC_DIR = join(__dirname, '..');
const LAB_SRC_DIR = join(__dirname, '../../../lab/src');
const RICHTEXT_SRC_DIR = join(__dirname, '../../../richtext/src');
const LAB_PROMOTION_MANIFEST = join(
  __dirname,
  '../../../../internal/lab-readiness/manifest.mjs',
);

interface LabPromotionCandidate {
  sourceDir: string;
}

const {CANDIDATES: labPromotionCandidates} = require(
  LAB_PROMOTION_MANIFEST,
) as {CANDIDATES: LabPromotionCandidate[]};
const LAB_PROMOTION_DIRS = new Set(
  labPromotionCandidates.map(candidate => candidate.sourceDir),
);

// ---------------------------------------------------------------------------
// Source scanning: find themeProps() call sites via the TypeScript AST
// ---------------------------------------------------------------------------

interface ThemeTargetSite {
  /** Full stable class, e.g. 'astryx-progressbar-fill'. */
  className: string;
  /** Keys of the object literal passed as the 2nd arg (may be empty). */
  propKeys: string[];
  /** True when the 2nd arg exists but its keys can't be read statically. */
  isOpaque: boolean;
}

/**
 * Keys of a spread whose operand is a conditional object literal:
 * `...(cond && {a})`, `...(cond ? {a} : null)`, `...(cond || {a})`.
 * Returns null when the operand is anything else (a bag like `...rest`, or an
 * object with a computed key), which the caller treats as opaque.
 */
function conditionalSpreadKeys(expression: ts.Expression): string[] | null {
  const unwrap = (node: ts.Expression): ts.Expression =>
    ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node;

  const expr = unwrap(expression);
  const branches: ts.Expression[] = [];
  if (
    ts.isBinaryExpression(expr) &&
    (expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
      expr.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    branches.push(expr.right);
  } else if (ts.isConditionalExpression(expr)) {
    branches.push(expr.whenTrue, expr.whenFalse);
  } else if (ts.isObjectLiteralExpression(expr)) {
    branches.push(expr);
  } else {
    return null;
  }

  const keys: string[] = [];
  for (const branch of branches) {
    const object = unwrap(branch);
    // A falsy filler arm (`null`, `undefined`) contributes no keys; anything
    // else that is not an object literal hides its keys, so give up.
    if (
      object.kind === ts.SyntaxKind.NullKeyword ||
      (ts.isIdentifier(object) && object.text === 'undefined')
    ) {
      continue;
    }
    if (!ts.isObjectLiteralExpression(object)) {
      return null;
    }
    for (const prop of object.properties) {
      const name = prop.name;
      if (
        name != null &&
        (ts.isIdentifier(name) || ts.isStringLiteralLike(name))
      ) {
        keys.push(name.text);
      } else {
        return null;
      }
    }
  }
  return keys;
}

/**
 * The keys of a `themeProps()` props argument, and whether any key cannot be
 * read statically. A bag such as `...rest`, a computed key, or a variable or
 * call passed as the whole argument makes the result opaque.
 */
function themePropsKeys(propsArg: ts.Expression | undefined): {
  keys: string[];
  isOpaque: boolean;
} {
  const result = {keys: [] as string[], isOpaque: false};
  if (propsArg == null) {
    return result;
  }
  if (!ts.isObjectLiteralExpression(propsArg)) {
    result.isOpaque = true;
    return result;
  }
  for (const prop of propsArg.properties) {
    if (ts.isSpreadAssignment(prop)) {
      // A conditional spread of an object literal, such as `...(type &&
      // {type})`, has statically known keys. If it were opaque, the
      // `astryx-heading` `type` key would stay undocumented, which is the
      // drift this file exists to catch.
      const spreadKeys = conditionalSpreadKeys(prop.expression);
      if (spreadKeys == null) {
        result.isOpaque = true;
      } else {
        result.keys.push(...spreadKeys);
      }
      continue;
    }
    const name = prop.name;
    if (
      name != null &&
      (ts.isIdentifier(name) || ts.isStringLiteralLike(name))
    ) {
      result.keys.push(name.text);
    } else {
      result.isOpaque = true;
    }
  }
  return result;
}

/**
 * Extract every `themeProps('name', {...})` call from a source file.
 *
 * Uses the AST rather than a regex because the call sites use every object
 * form: shorthand (`{variant}`), renamed (`{variant: fillVariant}` — the KEY is
 * the prop, not the value), and multi-line. A regex reading identifiers after
 * `:` would record `fillVariant`, a prop that does not exist.
 */
function extractThemeTargets(
  sourceText: string,
  fileName = 'source.tsx',
): ThemeTargetSite[] {
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    /* setParentNodes */ true,
    fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );

  const sites: ThemeTargetSite[] = [];

  const visit = (node: ts.Node): void => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'themeProps'
    ) {
      const [nameArg, propsArg] = node.arguments;

      // Only string-literal component names are resolvable. A dynamic name
      // can't be checked statically; skip rather than guess.
      if (nameArg != null && ts.isStringLiteralLike(nameArg)) {
        const {keys, isOpaque} = themePropsKeys(propsArg);
        const site: ThemeTargetSite = {
          className: stableClassName(nameArg.text),
          propKeys: keys,
          isOpaque,
        };

        sites.push(site);
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return sites;
}

// ---------------------------------------------------------------------------
// The extractor must be right before its verdicts mean anything.
// ---------------------------------------------------------------------------

describe('extractThemeTargets', () => {
  it('reads a bare call with no props', () => {
    expect(extractThemeTargets(`themeProps('progress-bar-track')`)).toEqual([
      {className: 'astryx-progress-bar-track', propKeys: [], isOpaque: false},
    ]);
  });

  it('reads shorthand props', () => {
    expect(
      extractThemeTargets(`themeProps('progress-bar', {variant})`),
    ).toEqual([
      {
        className: 'astryx-progress-bar',
        propKeys: ['variant'],
        isOpaque: false,
      },
    ]);
  });

  it('records the KEY, not the value, when a prop is renamed', () => {
    // The trap a regex falls into: `fillVariant` is a local, not a prop.
    expect(
      extractThemeTargets(
        `themeProps('progress-bar-fill', {variant: fillVariant})`,
      ),
    ).toEqual([
      {
        className: 'astryx-progress-bar-fill',
        propKeys: ['variant'],
        isOpaque: false,
      },
    ]);
  });

  it('reads multi-line object literals', () => {
    const src = `
      const p = themeProps('outline', {
        variant,
        size: resolvedSize,
      });
    `;
    expect(extractThemeTargets(src)).toEqual([
      {
        className: 'astryx-outline',
        propKeys: ['variant', 'size'],
        isOpaque: false,
      },
    ]);
  });

  it('reads a call whose result is immediately accessed', () => {
    // Table does `themeProps('table').className` — still a rendered class.
    expect(extractThemeTargets(`themeProps('table').className`)).toEqual([
      {className: 'astryx-table', propKeys: [], isOpaque: false},
    ]);
  });

  it('finds every call in a file', () => {
    const src = `
      <div {...themeProps('card', {variant})}>
        <span {...themeProps('card-header')} />
      </div>
    `;
    expect(extractThemeTargets(src).map(s => s.className)).toEqual([
      'astryx-card',
      'astryx-card-header',
    ]);
  });

  it('reads the keys of a conditional spread', () => {
    // Heading's reflected visual props, including conditional type/weight.
    const [site] = extractThemeTargets(
      `themeProps('heading', {level, color, ...(type && {type}), ...(weight && {weight})})`,
    );
    expect(site.propKeys).toEqual(['level', 'color', 'type', 'weight']);
    expect(site.isOpaque).toBe(false);
  });

  it('reads both arms of a ternary spread', () => {
    const [site] = extractThemeTargets(
      `themeProps('card', {...(isOpen ? {expanded} : {collapsed})})`,
    );
    expect(site.propKeys).toEqual(['expanded', 'collapsed']);
    expect(site.isOpaque).toBe(false);
  });

  it('marks a spread props bag opaque rather than guessing its keys', () => {
    const [site] = extractThemeTargets(`themeProps('card', {...rest})`);
    expect(site.isOpaque).toBe(true);
    expect(site.propKeys).toEqual([]);
  });

  it('marks a conditional spread of a non-literal opaque', () => {
    const [site] = extractThemeTargets(`themeProps('card', {...(on && rest)})`);
    expect(site.isOpaque).toBe(true);
    expect(site.propKeys).toEqual([]);
  });

  it('marks a non-literal props bag opaque', () => {
    const [site] = extractThemeTargets(`themeProps('card', visualProps)`);
    expect(site.isOpaque).toBe(true);
  });

  it('ignores a dynamic component name it cannot resolve', () => {
    expect(extractThemeTargets(`themeProps(name, {variant})`)).toEqual([]);
  });

  it('ignores an unrelated function of a similar shape', () => {
    expect(extractThemeTargets(`stylex.props('card', {variant})`)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Painted prop axes: a prop that selects painted styles must reach themeProps()
// ---------------------------------------------------------------------------

/**
 * The shared catalog of style keys that a target can guarantee to a theme. The
 * guard counts a style map as painting only when one of its namespaces sets
 * one of these exact keys at the top level, so a prop that selects from that
 * map is a visual axis. A gap scale sets none of them and is out of scope.
 *
 * The guard does not check these shapes:
 * - a key that is not in the list, such as the longhand
 *   `borderInlineStartColor`;
 * - a key inside a nested block, such as a `'::before'` pseudo-element block;
 * - a namespace written as a function, such as `sm: v => ({fontSize: v})`;
 * - a map imported from another file;
 * - a lookup outside a `stylex.props()` call, such as inside
 *   `focusOutlineProps.focusVisible()`;
 * - a lookup keyed by an expression, such as `sizeStyles[size ?? 'sm']`, and
 *   not by a destructured prop name;
 * - a lookup in a nested function that destructures its own props, when the
 *   lookup key is a prop of the function around it.
 */
const GUARANTEED_STYLE_KEYS: ReadonlySet<string> = new Set([
  // Paint
  'color',
  'backgroundColor',
  'opacity',
  'outlineColor',
  'outlineOffset',
  'outlineStyle',
  'outlineWidth',
  'boxShadow',
  'textShadow',
  // Border and shape
  'borderColor',
  'borderStyle',
  'borderWidth',
  'borderRadius',
  // Typography
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textDecorationColor',
  'textDecorationLine',
  'textDecorationStyle',
  'textDecorationThickness',
  'textTransform',
  // Padding
  'padding',
  'paddingBlock',
  'paddingBlockStart',
  'paddingBlockEnd',
  'paddingInline',
  'paddingInlineStart',
  'paddingInlineEnd',
]);

interface UnreflectedStyleAxis {
  /** The function that destructures the prop, e.g. 'ChatComposer'. */
  component: string;
  /** The prop name, not its local binding, e.g. 'elevation'. */
  prop: string;
  /** The `stylex.create()` map the prop indexes, e.g. 'elevationStyles'. */
  styleMap: string;
  line: number;
}

type FunctionNode =
  ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction;

function isFunctionNode(node: ts.Node): node is FunctionNode {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node)
  );
}

function isStylexCall(node: ts.Node, method: string): boolean {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    ts.isIdentifier(node.expression.expression) &&
    node.expression.expression.text === 'stylex' &&
    node.expression.name.text === method
  );
}

/** Names of the `stylex.create()` maps in a file that set a guaranteed key. */
function paintingStyleMaps(sourceFile: ts.SourceFile): Set<string> {
  const maps = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer != null &&
      isStylexCall(node.initializer, 'create')
    ) {
      const [namespaces] = (node.initializer as ts.CallExpression).arguments;
      const paints =
        namespaces != null &&
        ts.isObjectLiteralExpression(namespaces) &&
        namespaces.properties.some(
          namespace =>
            ts.isPropertyAssignment(namespace) &&
            ts.isObjectLiteralExpression(namespace.initializer) &&
            namespace.initializer.properties.some(
              style =>
                style.name != null &&
                (ts.isIdentifier(style.name) ||
                  ts.isStringLiteralLike(style.name)) &&
                GUARANTEED_STYLE_KEYS.has(style.name.text),
            ),
        );
      if (paints) {
        maps.add(node.name.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return maps;
}

/**
 * Local binding -> prop name for the props a function destructures, from its
 * first parameter or from `const {...} = props` at the top of its body.
 */
function destructuredProps(fn: FunctionNode): Map<string, string> {
  const bindings = new Map<string, string>();
  const read = (pattern: ts.ObjectBindingPattern): void => {
    for (const element of pattern.elements) {
      if (element.dotDotDotToken != null || !ts.isIdentifier(element.name)) {
        continue;
      }
      const propName = element.propertyName ?? element.name;
      if (ts.isIdentifier(propName) || ts.isStringLiteralLike(propName)) {
        bindings.set(element.name.text, propName.text);
      }
    }
  };
  const [first] = fn.parameters;
  if (first == null) {
    return bindings;
  }
  if (ts.isObjectBindingPattern(first.name)) {
    read(first.name);
  } else if (
    ts.isIdentifier(first.name) &&
    fn.body != null &&
    ts.isBlock(fn.body)
  ) {
    const propsName = first.name.text;
    for (const statement of fn.body.statements) {
      if (!ts.isVariableStatement(statement)) {
        continue;
      }
      for (const declaration of statement.declarationList.declarations) {
        if (
          ts.isObjectBindingPattern(declaration.name) &&
          declaration.initializer != null &&
          ts.isIdentifier(declaration.initializer) &&
          declaration.initializer.text === propsName
        ) {
          read(declaration.name);
        }
      }
    }
  }
  return bindings;
}

function functionName(fn: FunctionNode): string {
  if (fn.name != null) {
    return fn.name.text;
  }
  const {parent} = fn;
  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  return '(anonymous)';
}

/**
 * Each prop that indexes a painting style map inside `stylex.props()` while no
 * `themeProps()` call in the same function passes that prop. A theme can then
 * restyle the target but cannot tell the prop's values apart.
 *
 * A function that destructures props is one component. A nested function that
 * destructures its own props is a separate component and is checked by
 * itself; a nested callback that does not, such as a render callback, belongs
 * to the function around it.
 */
function findUnreflectedStyleAxes(
  sourceText: string,
  fileName = 'source.tsx',
): UnreflectedStyleAxis[] {
  const sourceFile = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    /* setParentNodes */ true,
    fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const paintingMaps = paintingStyleMaps(sourceFile);
  const findings: UnreflectedStyleAxis[] = [];

  const checkComponent = (fn: FunctionNode, props: Map<string, string>) => {
    const reflected = new Set<string>();
    let reflectsUnknownKeys = false;
    const lookups: Omit<UnreflectedStyleAxis, 'component'>[] = [];

    const visit = (node: ts.Node, isInStyleCall: boolean): void => {
      if (
        node !== fn &&
        isFunctionNode(node) &&
        destructuredProps(node).size > 0
      ) {
        return;
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'themeProps'
      ) {
        const {keys, isOpaque} = themePropsKeys(node.arguments[1]);
        keys.forEach(key => reflected.add(key));
        if (isOpaque) {
          reflectsUnknownKeys = true;
        }
      }
      const isStyleCall = isInStyleCall || isStylexCall(node, 'props');
      if (
        isStyleCall &&
        ts.isElementAccessExpression(node) &&
        ts.isIdentifier(node.expression) &&
        paintingMaps.has(node.expression.text) &&
        ts.isIdentifier(node.argumentExpression)
      ) {
        const prop = props.get(node.argumentExpression.text);
        if (prop != null) {
          lookups.push({
            prop,
            styleMap: node.expression.text,
            line:
              sourceFile.getLineAndCharacterOfPosition(node.getStart()).line +
              1,
          });
        }
      }
      ts.forEachChild(node, child => visit(child, isStyleCall));
    };
    visit(fn, false);

    // An opaque props bag may carry the prop; reading it would be a guess.
    if (reflectsUnknownKeys) {
      return;
    }
    const component = functionName(fn);
    for (const lookup of lookups) {
      if (!reflected.has(lookup.prop)) {
        findings.push({component, ...lookup});
      }
    }
  };

  const visit = (node: ts.Node): void => {
    if (isFunctionNode(node)) {
      const props = destructuredProps(node);
      if (props.size > 0) {
        checkComponent(node, props);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return findings;
}

describe('findUnreflectedStyleAxes', () => {
  it('flags a painted axis that no themeProps() call passes', () => {
    const source = `
      const elevationStyles = stylex.create({low: {boxShadow: 'x'}});
      export function Banner({container, status, elevation = 'low'}) {
        return (
          <div {...stylex.props(styles.root, elevationStyles[elevation])}>
            <div {...mergeProps(themeProps('banner', {container, status}))} />
          </div>
        );
      }
    `;
    expect(findUnreflectedStyleAxes(source)).toEqual([
      {
        component: 'Banner',
        prop: 'elevation',
        styleMap: 'elevationStyles',
        line: 5,
      },
    ]);
  });

  it('accepts the axis once a themeProps() call passes it', () => {
    const source = `
      const elevationStyles = stylex.create({low: {boxShadow: 'x'}});
      export function Card({elevation}) {
        return <div {...mergeProps(themeProps('card', {elevation}), stylex.props(elevationStyles[elevation]))} />;
      }
    `;
    expect(findUnreflectedStyleAxes(source)).toEqual([]);
  });

  it('matches the prop name, not its local binding', () => {
    const source = `
      const radiusStyles = stylex.create({3: {borderRadius: 'x'}});
      export function Skeleton({radius: radiusProp = 3}) {
        return <div {...mergeProps(themeProps('skeleton', {radius: radiusProp}), stylex.props(radiusStyles[radiusProp]))} />;
      }
      export function Broken({radius: radiusProp = 3}) {
        return <div {...mergeProps(themeProps('broken'), stylex.props(radiusStyles[radiusProp]))} />;
      }
    `;
    expect(
      findUnreflectedStyleAxes(source).map(f => `${f.component}.${f.prop}`),
    ).toEqual(['Broken.radius']);
  });

  it('reads props destructured from a props parameter', () => {
    const source = `
      const sizeStyles = stylex.create({sm: {fontSize: 'x'}});
      export function Code(props) {
        const {size} = props;
        return <code {...mergeProps(themeProps('code'), stylex.props(size && sizeStyles[size]))} />;
      }
    `;
    expect(
      findUnreflectedStyleAxes(source).map(f => `${f.component}.${f.prop}`),
    ).toEqual(['Code.size']);
  });

  it('ignores a map that sets only layout keys', () => {
    const source = `
      const gapStyles = stylex.create({2: {gap: 'x'}});
      export function List({gap}) {
        return <div {...mergeProps(themeProps('list'), stylex.props(gapStyles[gap]))} />;
      }
    `;
    expect(findUnreflectedStyleAxes(source)).toEqual([]);
  });

  it('ignores a lookup keyed by a value that is not a prop', () => {
    const source = `
      const sizeStyles = stylex.create({sm: {fontSize: 'x'}});
      export function Field({label}) {
        const size = useContextSize();
        return <div {...mergeProps(themeProps('field'), stylex.props(sizeStyles[size]))}>{label}</div>;
      }
    `;
    expect(findUnreflectedStyleAxes(source)).toEqual([]);
  });

  it('counts a lookup inside a render callback for the function around it', () => {
    const source = `
      const itemSizeStyles = stylex.create({md: {paddingBlock: 'x'}});
      export function Menu({items, size}) {
        const renderItem = item => <div {...stylex.props(itemSizeStyles[size])}>{item}</div>;
        return <div {...themeProps('menu')}>{items.map(renderItem)}</div>;
      }
    `;
    expect(
      findUnreflectedStyleAxes(source).map(f => `${f.component}.${f.prop}`),
    ).toEqual(['Menu.size']);
  });

  it('skips a function whose themeProps() keys it cannot read', () => {
    const source = `
      const sizeStyles = stylex.create({sm: {fontSize: 'x'}});
      export function Opaque({size, ...rest}) {
        return <div {...mergeProps(themeProps('opaque', rest), stylex.props(sizeStyles[size]))} />;
      }
    `;
    expect(findUnreflectedStyleAxes(source)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Discovery: every component dir's rendered classes vs its documented targets
// ---------------------------------------------------------------------------

interface DocTarget {
  className: string;
  visualProps?: string[];
  states?: string[];
}

type DocBlock = {theming?: {targets?: DocTarget[]}};
type ComponentDocModule = {docs?: DocBlock; docsZh?: DocBlock};

interface ComponentInfo {
  packageName: 'core' | 'lab' | 'richtext';
  dir: string;
  sites: ThemeTargetSite[];
  /** Absolute paths of the source files in `dir`, without tests. */
  sourceFiles: string[];
  /** The doc blocks that carry theming.targets, by the key they live under. */
  docBlocks: {key: 'docs' | 'docsZh'; file: string; targets: DocTarget[]}[];
}

/**
 * Every `*.doc.mjs` under src that declares a theming target for one of
 * `classNames`. Lets a component be checked against the doc that documents it,
 * wherever that file lives.
 *
 * Reads the file as text rather than requiring it: this runs for directories
 * that have no doc of their own, so most candidates are misses.
 */
function docFilesDocumenting(
  srcDir: string,
  classNames: Set<string>,
): string[] {
  const matches: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, {withFileTypes: true})) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(p);
      } else if (entry.name.endsWith('.doc.mjs')) {
        const source = readFileSync(p, 'utf-8');
        for (const className of classNames) {
          if (source.includes(`'${className}'`)) {
            matches.push(p);
            break;
          }
        }
      }
    }
  };
  walk(srcDir);
  return matches;
}

/**
 * Every directory under `srcDir`, at any depth, relative to `srcDir`.
 *
 * Not just the top level: a component's sources are not always its own direct
 * children — Table's plugins render from `Table/plugins/<name>/`. Scanning only
 * the top level exempted every one of those from this guard, which is the same
 * silent-exemption shape #3741 was filed about.
 *
 * Takes `srcDir` rather than closing over a module constant so it serves both
 * packages, which is what the Lab enrollment above needs.
 */
function sourceDirs(srcDir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    for (const entry of readdirSync(join(srcDir, rel), {
      withFileTypes: true,
    })) {
      if (entry.isDirectory()) {
        const child = rel === '' ? entry.name : join(rel, entry.name);
        out.push(child);
        walk(child);
      }
    }
  };
  walk('');
  // The package root itself. A package that keeps its components as flat
  // files rather than one directory each (richtext) has no subdirectory to
  // find, so without this it is silently discovered as zero components.
  out.push('');
  return out;
}

function discoverComponents(
  srcDir: string,
  packageName: ComponentInfo['packageName'],
  requiredDirs: ReadonlySet<string> = new Set(),
): ComponentInfo[] {
  const results: ComponentInfo[] = [];

  for (const dir of sourceDirs(srcDir)) {
    const dirPath = join(srcDir, dir);
    const dirEntries = readdirSync(dirPath);

    const sourceFiles = dirEntries.filter(
      f =>
        (f.endsWith('.tsx') || f.endsWith('.ts')) &&
        !f.includes('.test.') &&
        !f.endsWith('.d.ts'),
    );

    const sites: ThemeTargetSite[] = [];
    for (const f of sourceFiles) {
      const filePath = join(dirPath, f);
      sites.push(
        ...extractThemeTargets(readFileSync(filePath, 'utf-8'), filePath),
      );
    }
    if (sites.length === 0) {
      continue;
    }

    // A component's doc file usually sits beside its source, but not always:
    // `Heading/Heading.tsx` is documented by `Text/Text.doc.mjs`. Requiring a
    // same-directory doc silently exempted every such component — Heading
    // among them. Fall back to whichever doc file documents the classes this
    // directory renders.
    //
    // Both paths match the on-disk listing rather than existsSync: on
    // case-insensitive filesystems existsSync would match a differently-cased
    // doc file that CI never checks. (Same guard as derivedVarRegistry.test.ts.)
    // `basename`, not `dir`: a nested source dir is a path
    // (`Table/plugins/foo`), and its own doc file is named for the last
    // segment.
    const ownDoc = `${basename(dir)}.doc.mjs`;
    const docFiles = dirEntries.includes(ownDoc)
      ? [join(dirPath, ownDoc)]
      : docFilesDocumenting(srcDir, new Set(sites.map(s => s.className)));
    if (docFiles.length === 0) {
      continue;
    }

    const docBlocks: ComponentInfo['docBlocks'] = [];
    for (const docFile of docFiles) {
      let mod: ComponentDocModule;
      try {
        mod = require(docFile) as ComponentDocModule;
      } catch {
        continue;
      }
      for (const key of ['docs', 'docsZh'] as const) {
        const targets = mod[key]?.theming?.targets;
        // A normal Core or Lab component enrolls by declaring a theming
        // surface. Promotion candidates are also enrolled here so a missing
        // block is a failure rather than a silently skipped readiness gap.
        if (targets != null) {
          docBlocks.push({key, file: relative(srcDir, docFile), targets});
        }
      }
    }
    const participates =
      packageName === 'core'
        ? docBlocks.length > 0
        : requiredDirs.has(dir) || docBlocks.length > 0;
    if (!participates) {
      continue;
    }

    results.push({
      packageName,
      dir,
      sites,
      sourceFiles: sourceFiles.map(f => join(dirPath, f)),
      docBlocks,
    });
  }
  return results;
}

// ---------------------------------------------------------------------------
// The guard
// ---------------------------------------------------------------------------

const participatingComponents = [
  ...discoverComponents(CORE_SRC_DIR, 'core'),
  ...discoverComponents(LAB_SRC_DIR, 'lab', LAB_PROMOTION_DIRS),
  ...discoverComponents(RICHTEXT_SRC_DIR, 'richtext'),
];

describe('theming.targets matches the themeProps() call sites', () => {
  const components = participatingComponents;

  it('finds participating Core and Lab components', () => {
    // A refactor that renames themeProps or drops the Lab package from this
    // inventory must not silently disable either side of the guard.
    expect(components.some(component => component.packageName === 'core')).toBe(
      true,
    );
    expect(components.some(component => component.packageName === 'lab')).toBe(
      true,
    );
    // richtext keeps its components as flat files, so a regression in
    // directory discovery would enroll zero of them and the guard would pass
    // on an unchecked package rather than fail.
    expect(
      components.some(component => component.packageName === 'richtext'),
    ).toBe(true);
  });

  it('enrolls every Lab promotion candidate and explicit theming capability', () => {
    const labDirs = new Set(
      components
        .filter(component => component.packageName === 'lab')
        .map(component => component.dir),
    );
    expect([...LAB_PROMOTION_DIRS].filter(dir => !labDirs.has(dir))).toEqual(
      [],
    );
    expect(LAB_PROMOTION_DIRS.has('CircularProgress')).toBe(false);
    expect(labDirs.has('CircularProgress')).toBe(true);
    expect(labDirs.has('Schedule')).toBe(false);
  });

  for (const {packageName, dir, sites, docBlocks} of components) {
    const componentLabel = `${packageName}/${dir}`;
    const renderedClasses = [...new Set(sites.map(s => s.className))].sort();

    it(`${componentLabel}: participating components declare theming metadata`, () => {
      expect(
        docBlocks,
        `${componentLabel} participates in the public theming contract but has ` +
          `no loadable .doc.mjs theming.targets. Lab components participate ` +
          `when they declare theming.targets or enter the promotion manifest.`,
      ).not.toHaveLength(0);
    });

    for (const {key, file, targets} of docBlocks) {
      const documented = new Set(targets.map(t => t.className));

      it(`${componentLabel} (${file} ${key}): every rendered class is documented`, () => {
        const undocumented = renderedClasses.filter(c => !documented.has(c));
        expect(
          undocumented,
          `${componentLabel} renders ${undocumented.length} astryx-* class(es) that ` +
            `${file} ${key}.theming.targets does not document: ` +
            `${undocumented.join(', ')}. An undocumented class is an ` +
            `unthemeable element — theme authors and codegen read targets[] ` +
            `to learn which selectors exist. Add {className: '...'} entries.`,
        ).toEqual([]);
      });

      it(`${componentLabel} (${file} ${key}): every visual prop passed to themeProps is documented`, () => {
        const missing: string[] = [];
        for (const site of sites) {
          const target = targets.find(t => t.className === site.className);
          if (target == null) {
            continue; // Reported by the class test above.
          }
          const known = new Set([
            ...(target.visualProps || []),
            ...(target.states || []),
          ]);
          for (const propKey of site.propKeys) {
            if (!known.has(propKey)) {
              missing.push(`${site.className}: ${propKey}`);
            }
          }
        }
        expect(
          [...new Set(missing)],
          `${dir} passes prop keys to themeProps() that ${file} ` +
            `${key}.theming.targets does not list under visualProps/states. ` +
            `Each one is a [data-*] selector consumers cannot discover.`,
        ).toEqual([]);
      });
    }
  }
});

/**
 * Painted axes that do not reach themeProps(). Each key is `Component.prop`.
 * Each value says why: the record claim that keeps the axis unreflected, or
 * the gap that blocks a target. Remove a gap entry when the axis reaches
 * themeProps(). A stale entry fails the guard.
 */
const UNREFLECTED_STYLE_AXIS_EXCEPTIONS: ReadonlyMap<string, string> = new Map([
  [
    'ChatComposer.elevation',
    'The composer body paints the elevation but has no target. How to expose ' +
      'the body to themes is an open owner decision.',
  ],
  [
    'Skeleton.radius',
    'component:Skeleton FR2: radius is callsite geometry, like width and ' +
      'height, and is not reflected.',
  ],
]);

describe('every painted prop axis reaches themeProps()', () => {
  const findings = participatingComponents.flatMap(
    ({packageName, dir, sourceFiles}) =>
      sourceFiles
        .filter(file => !file.includes('.stories.'))
        .flatMap(file =>
          findUnreflectedStyleAxes(readFileSync(file, 'utf-8'), file).map(
            finding => ({
              ...finding,
              key: `${finding.component}.${finding.prop}`,
              where: `${packageName}/${dir}/${basename(file)}:${finding.line}`,
            }),
          ),
        ),
  );

  it('reflects every painted axis or lists it as an exception', () => {
    const unexplained = findings
      .filter(finding => !UNREFLECTED_STYLE_AXIS_EXCEPTIONS.has(finding.key))
      .map(
        finding =>
          `${finding.where}: ${finding.component} selects painted styles ` +
          `with \`${finding.styleMap}[${finding.prop}]\`, but no themeProps() ` +
          `call passes \`${finding.prop}\`. A theme cannot select the ` +
          `\`${finding.prop}\` values. Add \`${finding.prop}\` to the ` +
          `themeProps() call on the target that paints it. If a record ` +
          `keeps the axis unreflected, or no target paints it, add an ` +
          `UNREFLECTED_STYLE_AXIS_EXCEPTIONS entry that says why.`,
      );
    expect(unexplained).toEqual([]);
  });

  it('has no stale exceptions', () => {
    const found = new Set(findings.map(finding => finding.key));
    const stale = [...UNREFLECTED_STYLE_AXIS_EXCEPTIONS.keys()].filter(
      key => !found.has(key),
    );
    expect(
      stale,
      'These exceptions no longer match an unreflected painted axis. ' +
        'Remove them.',
    ).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// INV5: a target stacked on another component's target is an anatomy part
// ---------------------------------------------------------------------------

/**
 * A `themeProps('<target>')` spread on a JSX element whose tag is an Astryx
 * component that renders a target of its own: the element then carries both.
 */
interface StackedSite {
  target: string;
  /** The target the tag's component renders on the same element. */
  composes: string;
  tag: string;
  /** Repository-relative `path:line`. */
  where: string;
}

/** `ToggleButton` → `toggle-button`, the name a component's own target takes. */
function kebabCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

/** The `themeProps('<name>')` call this node is, if it is one. */
function themePropsNamesAt(node: ts.Node, out: string[]): void {
  if (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'themeProps' &&
    node.arguments[0] != null &&
    ts.isStringLiteralLike(node.arguments[0])
  ) {
    out.push(node.arguments[0].text);
  }
}

function themePropsNames(node: ts.Node, out: string[]): void {
  themePropsNamesAt(node, out);
  ts.forEachChild(node, child => themePropsNames(child, out));
}

interface ParsedSource {
  sourceFile: ts.SourceFile;
  where: (node: ts.Node) => string;
}

/**
 * One program over every source, with no imports resolved and no library:
 * TypeScript's binder and checker answer which declaration each name refers
 * to, so parameters, loop and catch bindings, `var`, accessors and shadowed
 * imports follow the language's own scoping.
 */
function createProgram(
  sources: ReadonlyArray<{text: string; fileName: string}>,
): {checker: ts.TypeChecker; parsed: ParsedSource[]} {
  const options: ts.CompilerOptions = {
    noResolve: true,
    noLib: true,
    allowJs: true,
    jsx: ts.JsxEmit.Preserve,
    target: ts.ScriptTarget.Latest,
  };
  const files = new Map(
    sources.map(({text, fileName}) => [
      fileName,
      ts.createSourceFile(
        fileName,
        text,
        ts.ScriptTarget.Latest,
        true,
        fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
      ),
    ]),
  );
  const host: ts.CompilerHost = {
    ...ts.createCompilerHost(options),
    getSourceFile: fileName => files.get(fileName),
    fileExists: fileName => files.has(fileName),
    readFile: () => undefined,
    writeFile: () => {},
  };
  const program = ts.createProgram([...files.keys()], options, host);
  const parsed = [...files.values()].map(sourceFile => ({
    sourceFile,
    where: (node: ts.Node) =>
      `${sourceFile.fileName}:${sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1}`,
  }));
  return {checker: program.getTypeChecker(), parsed};
}

/** The declaration a name refers to, through a shorthand property too. */
function declarationOf(
  node: ts.Identifier,
  checker: ts.TypeChecker,
): ts.Declaration | undefined {
  const symbol = ts.isShorthandPropertyAssignment(node.parent)
    ? checker.getShorthandAssignmentValueSymbol(node.parent)
    : checker.getSymbolAtLocation(node);
  return symbol?.declarations?.[0];
}

/**
 * What a declaration holds that a target can come from: a variable's
 * initializer (each name of a destructuring included), or a helper's body.
 * A parameter, a loop or catch binding, a property or an accessor holds
 * nothing to follow.
 */
function valueOf(declaration: ts.Declaration): ts.Node | undefined {
  let at: ts.Node = declaration;
  while (ts.isBindingElement(at)) {
    at = at.parent.parent;
  }
  if (ts.isVariableDeclaration(at)) {
    const list = at.parent;
    const isLoopBinding =
      ts.isVariableDeclarationList(list) &&
      (ts.isForOfStatement(list.parent) || ts.isForInStatement(list.parent));
    return isLoopBinding ? undefined : at.initializer;
  }
  if (
    ts.isFunctionDeclaration(declaration) &&
    declaration.name != null &&
    // A component is a tag, not a helper: its own targets are its own.
    !/^[A-Z]/.test(declaration.name.text)
  ) {
    return declaration.body;
  }
  return undefined;
}

/** The imported name a JSX tag refers to, or null for a local name. */
function importedName(
  tag: ts.JsxTagNameExpression,
  checker: ts.TypeChecker,
): string | null {
  if (!ts.isIdentifier(tag)) {
    return null;
  }
  const declaration = declarationOf(tag, checker);
  if (declaration != null && ts.isImportSpecifier(declaration)) {
    return (declaration.propertyName ?? declaration.name).text;
  }
  if (declaration != null && ts.isImportClause(declaration)) {
    return declaration.name?.text ?? null;
  }
  return null;
}

/**
 * For each component declared with `function` whose body returns one JSX
 * element of another component at its top level
 * (`return <Button {...props} isIconOnly />`), the tag it returns. A tag with
 * no target of its own composes the target of the component it returns.
 */
function returnedTags(parsed: ParsedSource, out: Map<string, string>): void {
  const visit = (node: ts.Node): void => {
    if (
      ts.isFunctionDeclaration(node) &&
      node.name != null &&
      node.body != null
    ) {
      const name = node.name.text;
      for (const statement of node.body.statements) {
        if (ts.isReturnStatement(statement) && statement.expression != null) {
          let expression: ts.Expression = statement.expression;
          while (ts.isParenthesizedExpression(expression)) {
            expression = expression.expression;
          }
          if (
            ts.isJsxSelfClosingElement(expression) ||
            ts.isJsxElement(expression)
          ) {
            const opening = ts.isJsxElement(expression)
              ? expression.openingElement
              : expression;
            out.set(name, opening.tagName.getText(parsed.sourceFile));
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(parsed.sourceFile);
}

/**
 * `themeProps()` names written in a placed expression, not inside a nested
 * JSX element: that element's targets are its own.
 */
function placedThemePropsNames(node: ts.Node, out: string[]): void {
  if (
    ts.isJsxElement(node) ||
    ts.isJsxSelfClosingElement(node) ||
    ts.isJsxFragment(node)
  ) {
    return;
  }
  themePropsNamesAt(node, out);
  ts.forEachChild(node, child => placedThemePropsNames(child, out));
}

/**
 * The `themeProps()` names an expression reaches: calls written in it, and
 * calls in what the names it uses hold, followed a few steps.
 */
function reachedThemeNames(
  expression: ts.Node,
  checker: ts.TypeChecker,
  depth = 0,
): string[] {
  const names: string[] = [];
  placedThemePropsNames(expression, names);
  if (depth < 4) {
    const visit = (node: ts.Node): void => {
      if (
        ts.isJsxElement(node) ||
        ts.isJsxSelfClosingElement(node) ||
        ts.isJsxFragment(node)
      ) {
        return;
      }
      if (ts.isIdentifier(node)) {
        const declaration = declarationOf(node, checker);
        const value = declaration == null ? undefined : valueOf(declaration);
        if (value != null && value !== expression) {
          names.push(...reachedThemeNames(value, checker, depth + 1));
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(expression);
  }
  return [...new Set(names)];
}

/**
 * Every stacked site in the given sources. `rootTarget(tag)` answers the
 * target a component tag renders on its own root, or null.
 */
function findStackedSites(
  sources: ReadonlyArray<{text: string; fileName: string}>,
): StackedSite[] {
  const {checker, parsed} = createProgram(sources);
  const targets = new Set<string>();
  const returns = new Map<string, string>();
  for (const source of parsed) {
    const names: string[] = [];
    themePropsNames(source.sourceFile, names);
    names.forEach(name => targets.add(name));
    returnedTags(source, returns);
  }
  const rootTarget = (tag: string, depth = 0): string | null => {
    if (targets.has(kebabCase(tag))) {
      return kebabCase(tag);
    }
    const next = returns.get(tag);
    return next != null && depth < 4 && /^[A-Z]/.test(next)
      ? rootTarget(next, depth + 1)
      : null;
  };

  const sites: StackedSite[] = [];
  for (const source of parsed) {
    const visit = (node: ts.Node): void => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(source.sourceFile);
        const importedAs = importedName(node.tagName, checker);
        const composes =
          /^[A-Z]/.test(tag) && importedAs != null
            ? rootTarget(importedAs)
            : null;
        if (composes != null) {
          for (const attribute of node.attributes.properties) {
            // A spread (`{...themeProps('x')}`, `{...p}`) or a `className`
            // (`className={themeProps('x').className}`) places a target.
            const placed = ts.isJsxSpreadAttribute(attribute)
              ? attribute.expression
              : ts.isJsxAttribute(attribute) &&
                  attribute.name.getText(source.sourceFile) === 'className'
                ? attribute.initializer
                : undefined;
            if (placed == null) {
              continue;
            }
            for (const target of reachedThemeNames(placed, checker)) {
              if (target !== composes) {
                sites.push({target, composes, tag, where: source.where(node)});
              }
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source.sourceFile);
  }
  return sites;
}

/**
 * How far a stacked target is from INV5, worst first: no anatomy entry maps
 * it; its record's Theming anatomy prose does not name the composed target;
 * or, for a target that is not its component's own root, no sentence of that
 * prose names both targets, which is where the record states the visual
 * contract it adds.
 */
const INV5_GAPS = ['no-entry', 'no-composed-name', 'no-contract'] as const;
type Inv5Gap = (typeof INV5_GAPS)[number];

interface AnatomyRecord {
  component: string;
  file: string;
  /** Part name → its target, for each entry that declares one. */
  targets: Map<string, string>;
  /** The Theming anatomy section without its JSON map. */
  prose: string;
}

const {parseAnatomyThemingBlock} =
  require('../../../../scripts/check-knowledge.mjs') as {
    parseAnatomyThemingBlock: (
      content: string,
      filePath: string,
    ) => {
      mapping: Record<string, {target?: string}> | null;
      problems: string[];
    };
  };

function readAnatomyRecord(
  content: string,
  file: string,
  component: string,
): AnatomyRecord | null {
  // Only a current record decides (INV5 (a)): a draft's map does not count.
  const authority = /^---\n[\s\S]*?^authority:\s*(\S+)/m.exec(content)?.[1];
  if (authority !== 'current') {
    return null;
  }
  const {mapping} = parseAnatomyThemingBlock(content, file);
  if (mapping == null) {
    return null;
  }
  const start = content.indexOf('### Theming anatomy');
  const rest = content.slice(start + '### Theming anatomy'.length);
  const end = rest.search(/^#{2,3} /m);
  const section = end < 0 ? rest : rest.slice(0, end);
  const targets = new Map<string, string>();
  for (const [part, entry] of Object.entries(mapping)) {
    if (typeof entry?.target === 'string') {
      targets.set(part, entry.target);
    }
  }
  return {
    component,
    file,
    targets,
    prose: section.replace(
      /<!--\s*anatomy-theming:v1\s*-->\s*```json[\s\S]*?```/,
      '',
    ),
  };
}

/** The gap a stacked target has against INV5, or null when it holds. */
function inv5Gap(
  site: Pick<StackedSite, 'target' | 'composes'>,
  records: ReadonlyArray<AnatomyRecord>,
): Inv5Gap | null {
  const owners = records.filter(record =>
    [...record.targets.values()].includes(site.target),
  );
  if (owners.length === 0) {
    return 'no-entry';
  }
  const composed = `\`${site.composes}\``;
  const own = `\`${site.target}\``;
  let best: Inv5Gap | null = 'no-composed-name';
  for (const record of owners) {
    if (!record.prose.includes(composed)) {
      continue;
    }
    if (kebabCase(record.component) === site.target) {
      return null;
    }
    const sentences = record.prose.split(/(?<=[.:;])\s+/);
    if (sentences.some(s => s.includes(own) && s.includes(composed))) {
      return null;
    }
    best = 'no-contract';
  }
  return best;
}

function inv5Message(
  site: StackedSite,
  gap: Inv5Gap,
  records: ReadonlyArray<AnatomyRecord>,
): string {
  const owner = records.find(record =>
    [...record.targets.values()].includes(site.target),
  );
  const reason =
    gap === 'no-entry'
      ? 'no current component record maps this element to an anatomy part with this target'
      : gap === 'no-composed-name'
        ? `component:${owner?.component} maps it, but its Theming anatomy prose does not name \`${site.composes}\``
        : `component:${owner?.component} names \`${site.composes}\`, but no sentence states the visual contract \`${site.target}\` adds there`;
  return [
    `INV5: \`${site.target}\` (${site.where}) lands on <${site.tag}>, which already carries \`${site.composes}\`.`,
    `${reason}.`,
    `A name only for theme selection is not a target. Select the element with existing targets instead: \`.astryx-${site.composes}\` and its reflected states, under an ancestor part's target from the component's anatomy map.`,
    `To keep the target, map it in its current component record's anatomy-theming map, name \`${site.composes}\` in the Theming anatomy prose, and, unless it is the component's root, state in one sentence naming both the visual contract it adds there.`,
    'stackedTargets.test.baseline.json only shrinks: do not add this row to it.',
  ].join('\n');
}

/** Each stacked row by `<target> on <composed target>`. */
function stackedKey(site: Pick<StackedSite, 'target' | 'composes'>): string {
  return `${site.target} on ${site.composes}`;
}

describe('findStackedSites', () => {
  it('finds a target spread on an imported component that renders its own', () => {
    const sites = findStackedSites([
      {
        fileName: 'Button.tsx',
        text: `export function Button() { return <button {...themeProps('button')} />; }`,
      },
      {
        fileName: 'ToggleButton.tsx',
        text: `import {Button} from '../Button';\nexport function ToggleButton() {\n  return <Button {...mergeProps(themeProps('toggle-button', {isSelected}), rest)} />;\n}`,
      },
    ]);
    expect(sites).toEqual([
      {
        target: 'toggle-button',
        composes: 'button',
        tag: 'Button',
        where: 'ToggleButton.tsx:3',
      },
    ]);
  });

  it('follows a component that returns another component', () => {
    const sites = findStackedSites([
      {
        fileName: 'Button.tsx',
        text: `export function Button() { return <button {...themeProps('button')} />; }`,
      },
      {
        fileName: 'IconButton.tsx',
        text: `import {Button} from '../Button';\nexport function IconButton(props) { return <Button {...props} isIconOnly />; }`,
      },
      {
        fileName: 'Copy.tsx',
        text: `import {IconButton} from '../IconButton';\nconst x = <IconButton {...themeProps('copy-button')} />;`,
      },
    ]);
    expect(sites.map(stackedKey)).toEqual(['copy-button on button']);
  });

  const BUTTON = {
    fileName: 'Button.tsx',
    text: `export function Button() { return <button {...themeProps('button')} />; }`,
  };

  it.each([
    [
      'through a variable',
      `const p = mergeProps(themeProps('copy-button'), rest);\nconst x = <Button {...p} />;`,
    ],
    [
      'through a destructured className',
      `const {className} = themeProps('copy-button');\nconst x = <Button className={className} />;`,
    ],
    [
      'through a className expression',
      `const x = <Button className={themeProps('copy-button').className} />;`,
    ],
    [
      'through a helper that returns it',
      `function rowProps() { return themeProps('copy-button'); }\nconst x = <Button {...rowProps()} />;`,
    ],
    [
      'through an aliased import',
      `const x = <Btn {...themeProps('copy-button')} />;`,
      `import {Button as Btn} from '../Button';`,
    ],
  ])(
    'finds a target placed %s',
    (_shape, body, imports = `import {Button} from '../Button';`) => {
      const sites = findStackedSites([
        BUTTON,
        {fileName: 'Copy.tsx', text: `${imports}\n${body}`},
      ]);
      expect(sites.map(stackedKey)).toEqual(['copy-button on button']);
    },
  );

  it('resolves a name in its own function, not one of the same name elsewhere', () => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Rows.tsx',
        text: [
          `import {Button} from '../Button';`,
          `function a() { const p = themeProps('a-row'); return <Button {...p} />; }`,
          `function b() { const p = {}; return <Button {...p} />; }`,
        ].join('\n'),
      },
    ]);
    expect(sites.map(site => `${stackedKey(site)} ${site.where}`)).toEqual([
      'a-row on button Rows.tsx:2',
    ]);
  });

  it.each([
    [
      'a render-prop parameter',
      `const {className} = themeProps('outer-row');\nconst x = <List render={({className}) => <Button className={className} />} />;`,
    ],
    [
      'a component parameter',
      `function rowProps() { return themeProps('helper-row'); }\nfunction B({rowProps}) { return <Button {...rowProps} />; }`,
    ],

    [
      'a callback parameter',
      `function A(items) { const p = themeProps('a-row'); return items.map(p => { return <Button {...p} />; }); }`,
    ],
  ])('lets %s shadow an outer name', (_shape, body) => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Shadow.tsx',
        text: `import {Button} from '../Button';\n${body}`,
      },
    ]);
    expect(sites).toEqual([]);
  });

  it('still follows a variable to another variable', () => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Chain.tsx',
        text: `import {Button} from '../Button';\nfunction A() { const q = themeProps('chain-row'); const p = q; return <Button {...p} />; }`,
      },
    ]);
    expect(sites.map(stackedKey)).toEqual(['chain-row on button']);
  });

  it.each([
    [
      'a loop binding that hides a later variable of the same name',
      `function A(items) { const out = []; for (const p of items) { out.push(<Button {...p} />); } const p = themeProps('late-row'); return out; }`,
    ],
    [
      'a parameter named like an imported component',
      `function Row({Button}) { return <Button {...themeProps('row')} />; }`,
    ],
    [
      'a getter named like an outer variable',
      `function A() { const className = themeProps('outer-row').className; void className; return <Button {...{get className() { return 'x'; }}} />; }`,
    ],
  ])('blames no target for %s', (_shape, body) => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Scope.tsx',
        text: `import {Button} from '../Button';\n${body}`,
      },
    ]);
    expect(sites).toEqual([]);
  });

  it('keeps a nested element’s target its own', () => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Icon.tsx',
        text: `export function Icon() { return <svg {...themeProps('icon')} />; }`,
      },
      {
        fileName: 'Nested.tsx',
        text: [
          `import {Button} from '../Button';`,
          `import {Icon} from '../Icon';`,
          `function A() { const props = {icon: <Icon {...themeProps('made-up-icon')} />}; return <Button {...props} />; }`,
        ].join('\n'),
      },
    ]);
    expect(sites.map(stackedKey)).toEqual(['made-up-icon on icon']);
  });

  it('follows a var out of the block it is written in', () => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Var.tsx',
        text: `import {Button} from '../Button';\nfunction A(c) { if (c) { var p = themeProps('var-row'); } return <Button {...p} />; }`,
      },
    ]);
    expect(sites.map(stackedKey)).toEqual(['var-row on button']);
  });

  it('does not follow a property name to a variable of the same name', () => {
    const sites = findStackedSites([
      BUTTON,
      {
        fileName: 'Prop.tsx',
        text: [
          `import {Button} from '../Button';`,
          `function b(props) {`,
          `  const className = themeProps('other-row').className;`,
          `  void className;`,
          `  return <Button className={props.className} />;`,
          `}`,
        ].join('\n'),
      },
    ]);
    expect(sites).toEqual([]);
  });

  it('ignores a local tag and a tag with no target of its own', () => {
    const sites = findStackedSites([
      {
        fileName: 'Item.tsx',
        text: `export function Item() { const Component = as; return <Component {...themeProps('item')} />; }`,
      },
      {
        fileName: 'Stack.tsx',
        text: `import {VStack} from '../Layout';\nconst x = <VStack {...themeProps('comments')} />;`,
      },
    ]);
    expect(sites).toEqual([]);
  });
});

describe('inv5Gap', () => {
  const record = (
    component: string,
    targets: Record<string, string>,
    prose: string,
  ) => ({
    component,
    file: `${component}.spec.md`,
    targets: new Map(Object.entries(targets)),
    prose,
  });

  it('reads only a current record', () => {
    const spec = (authority: string) =>
      [
        '---',
        `authority: ${authority}`,
        '---',
        '## Design relationships',
        '### Theming anatomy',
        '<!-- anatomy-theming:v1 -->',
        '```json',
        '{"Root": {"target": "toggle-button"}}',
        '```',
        'The root sits on Button’s `button`.',
      ].join('\n');
    expect(
      readAnatomyRecord(spec('draft'), 'ToggleButton.spec.md', 'ToggleButton'),
    ).toBeNull();
    expect(
      readAnatomyRecord(spec('current'), 'ToggleButton.spec.md', 'ToggleButton')
        ?.targets,
    ).toEqual(new Map([['Root', 'toggle-button']]));
  });

  it('reports a stacked target that no record maps', () => {
    expect(inv5Gap({target: 'made-up-row', composes: 'item'}, [])).toBe(
      'no-entry',
    );
  });

  it('reports a mapped target whose prose does not name the composed target', () => {
    expect(
      inv5Gap({target: 'menu-row', composes: 'item'}, [
        record('Menu', {Row: 'menu-row'}, 'The row paints its own fill.'),
      ]),
    ).toBe('no-composed-name');
  });

  it('passes a component root target once its prose names the composed target', () => {
    expect(
      inv5Gap({target: 'toggle-button', composes: 'button'}, [
        record(
          'ToggleButton',
          {Root: 'toggle-button'},
          'The root sits on Button’s `button`.',
        ),
      ]),
    ).toBeNull();
  });

  it('needs a contract sentence naming both targets for a part that is not the root', () => {
    expect(
      inv5Gap({target: 'menu-row', composes: 'item'}, [
        record('Menu', {Row: 'menu-row'}, 'Rows sit on `item`.'),
      ]),
    ).toBe('no-contract');
    expect(
      inv5Gap({target: 'menu-row', composes: 'item'}, [
        record(
          'Menu',
          {Row: 'menu-row'},
          '`menu-row` sits on `item` and paints a 2px inset radius that `item` does not.',
        ),
      ]),
    ).toBeNull();
  });
});

describe('stacked targets need their own anatomy part (INV5)', () => {
  const REPO_ROOT = join(__dirname, '../../../..');
  const BASELINE_FILE = join(__dirname, 'stackedTargets.test.baseline.json');

  const sourceFiles = (dir: string): string[] => {
    const out: string[] = [];
    for (const rel of sourceDirs(dir)) {
      for (const name of readdirSync(join(dir, rel))) {
        if (
          (name.endsWith('.tsx') || name.endsWith('.ts')) &&
          !name.includes('.test.') &&
          !name.includes('.stories.') &&
          !name.endsWith('.d.ts')
        ) {
          out.push(join(dir, rel, name));
        }
      }
    }
    return out;
  };

  const sources = [CORE_SRC_DIR, LAB_SRC_DIR, RICHTEXT_SRC_DIR]
    .flatMap(sourceFiles)
    .map(file => ({
      text: readFileSync(file, 'utf-8'),
      fileName: relative(REPO_ROOT, file),
    }));

  const recordsDir = join(REPO_ROOT, 'docs/specs/components');
  const records: AnatomyRecord[] = [];
  for (const rel of sourceDirs(recordsDir)) {
    for (const name of readdirSync(join(recordsDir, rel))) {
      if (name.endsWith('.spec.md')) {
        const file = join(recordsDir, rel, name);
        const record = readAnatomyRecord(
          readFileSync(file, 'utf-8'),
          relative(REPO_ROOT, file),
          name.replace(/\.spec\.md$/, ''),
        );
        if (record != null) {
          records.push(record);
        }
      }
    }
  }

  const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf-8')) as {
    rows: Record<string, Inv5Gap>;
  };

  const current = new Map<string, {site: StackedSite; gap: Inv5Gap}>();
  for (const site of findStackedSites(sources)) {
    const gap = inv5Gap(site, records);
    if (gap != null && !current.has(stackedKey(site))) {
      current.set(stackedKey(site), {site, gap});
    }
  }

  // The rows frozen when the check was added. The baseline may hold only
  // these: a row leaves when its record meets INV5 or the code stops placing
  // the target, and no other row takes its place.
  const FROZEN_KEYS: ReadonlySet<string> = new Set([
    'alert-dialog on dialog',
    'app-shell-sidenav on layout-panel',
    'banner-close on button',
    'banner-icon on icon',
    'calendar-nav on button',
    'chat-send-button on button',
    'checkbox-label on field-label',
    'checkbox-list on field',
    'clickable-card on card',
    'code-block-copy-button on button',
    'comment-composer on stack',
    'comment-thread on stack',
    'comments on stack',
    'complex-selector-indicator-icon on icon',
    'date-input-toggle-icon on icon',
    'date-range-input-toggle-icon on icon',
    'date-time-input-clock-icon on icon',
    'date-time-input-toggle-icon on icon',
    'dialog-header-close-icon on icon',
    'drawer-header-close-icon on icon',
    'dropdown-menu-divider on divider',
    'dropdown-menu-indicator-icon on icon',
    'dropdown-menu-item on item',
    'emoji-picker on stack',
    'field-status-icon on icon',
    'file-input-icon on icon',
    'input-clear-button on button',
    'input-clear-icon on icon',
    'input-status-icon on icon',
    'list-item on item',
    'markdown-blockquote on blockquote',
    'media-artwork on aspect-ratio',
    'media-captions-button on toggle-button',
    'media-fullscreen-button on button',
    'media-play-button on button',
    'media-playback-rate-button on button',
    'media-seek-button on button',
    'media-track-button on button',
    'media-volume-button on button',
    'multi-selector-indicator-icon on icon',
    'radio-list-item on item',
    'selectable-card on card',
    'selector-indicator-icon on icon',
    'selector-option on item',
    'switch-label on field-label',
    'timer on text',
    'timestamp on text',
    'timestamp-copy-button on button',
    'toast-close on button',
    'toggle-button on button',
    'transfer-list-item on item',
    'transfer-list-item on list-item',
  ]);

  it('keeps the baseline frozen: it holds exactly the frozen rows', () => {
    // A row leaves both lists together, so it cannot come back unseen.
    expect(
      Object.keys(baseline.rows).sort(),
      'stackedTargets.test.baseline.json only shrinks. Fix the record instead of adding a row; when a row leaves, remove it here and from FROZEN_KEYS.',
    ).toEqual([...FROZEN_KEYS].sort());
  });

  it('finds the stacked targets it guards', () => {
    expect(current.size).toBeGreaterThan(0);
  });

  it('fails a new stacked target that is not its own anatomy part', () => {
    const messages = [...current]
      .filter(([key]) => !(key in baseline.rows))
      .map(([, {site, gap}]) => inv5Message(site, gap, records));
    expect(messages, messages.join('\n\n')).toEqual([]);
  });

  it('fails a baseline row whose gap gets worse', () => {
    const worse = [...current]
      .filter(([key, {gap}]) => {
        const recorded = baseline.rows[key];
        return (
          recorded != null &&
          INV5_GAPS.indexOf(gap) < INV5_GAPS.indexOf(recorded)
        );
      })
      .map(([key, {gap}]) => `${key}: was ${baseline.rows[key]}, now ${gap}`);
    expect(
      worse,
      'These rows moved further from INV5. Restore the anatomy entry or prose the record lost; the baseline does not change.',
    ).toEqual([]);
  });

  it('shrinks the baseline as entries land', () => {
    const stale = Object.entries(baseline.rows)
      .filter(
        ([key, recorded]) =>
          current.get(key)?.gap !== recorded &&
          (current.get(key) == null ||
            INV5_GAPS.indexOf(current.get(key)!.gap) >
              INV5_GAPS.indexOf(recorded)),
      )
      .map(([key]) => key);
    expect(
      stale,
      'These rows now meet INV5 or are closer to it. Update or remove them in stackedTargets.test.baseline.json.',
    ).toEqual([]);
  });
});
