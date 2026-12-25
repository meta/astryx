// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Hook and function docs against the TypeScript signature of the export
 * they document. Each doc's export resolves through its `importPath` from an
 * app that installs every package, reading package source. A documented
 * parameter must exist with the same `required` flag, a declared parameter
 * or options property must be documented, a named return must be a property
 * of the return type, and a printed `signature` must name the code's
 * parameters. Type text is not compared.
 *
 * @position packages/cli/test/drift — hook and function signature drift
 */

import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../../..');
/** The workspace app that installs every package, so each import resolves. */
const APP = path.join(REPO, 'apps/docsite');
const ts = createRequire(path.join(REPO, 'package.json'))('typescript');

const PACKAGES = {
  core: '@astryxdesign/core',
  lab: '@astryxdesign/lab',
  charts: '@astryxdesign/charts',
  richtext: '@astryxdesign/richtext',
  vega: '@astryxdesign/vega',
};
const ROOTS = [
  ...Object.keys(PACKAGES).map(p => `packages/${p}/src`),
  'packages/cli/api',
  'packages/cli/authoring',
];

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(e => {
    if (['node_modules', 'dist', '__tests__'].includes(e.name)) return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return e.name.endsWith('.doc.mjs') ? [p] : [];
  });
}

/**
 * Every hook doc (a `use*` doc with params, returns or props, or any doc with
 * both params and returns) and function doc (`type: 'function'`), with the
 * module its export resolves from.
 */
async function signatureDocs() {
  const docs = [];
  for (const file of ROOTS.flatMap(r => walk(path.join(REPO, r)))) {
    const mod = await import(pathToFileURL(file).href);
    const d = mod.docs ?? mod.doc ?? mod.default;
    if (!d || typeof d !== 'object') continue;
    const isFunction = d.type === 'function';
    const isHook =
      (/^use[A-Z]/.test(d.name ?? '') && (d.params || d.returns || d.props)) ||
      (Array.isArray(d.params) && Array.isArray(d.returns));
    if (!isFunction && !isHook) continue;
    const rel = path.relative(REPO, file).split(path.sep).join('/');
    const pkg = /** @type {keyof typeof PACKAGES} */ (rel.split('/')[1]);
    let spec = d.importPath ?? d.import ?? null;
    if (!spec && PACKAGES[pkg]) {
      spec = d.subComponentOf
        ? `${PACKAGES[pkg]}/${d.subComponentOf}`
        : PACKAGES[pkg];
    }
    docs.push({
      file: rel,
      name: d.name,
      spec,
      params: d.params ?? d.props ?? [],
      paramsFrom: d.params ? 'params' : d.props ? 'props' : 'none',
      returns: d.returns ?? [],
      signature: d.signature ?? null,
    });
  }
  return docs;
}

/**
 * A compiler host that serves the probe modules from memory, so the check
 * writes nothing into the repository.
 * @param {Map<string, string>} probes
 * @param {any} options
 */
function memoryHost(probes, options) {
  const host = ts.createCompilerHost(options);
  const {fileExists, readFile, getSourceFile} = host;
  host.fileExists = (/** @type {string} */ f) =>
    probes.has(f) || fileExists.call(host, f);
  host.readFile = (/** @type {string} */ f) =>
    probes.get(f) ?? readFile.call(host, f);
  host.getSourceFile = (
    /** @type {string} */ f,
    /** @type {any} */ lang,
    /** @type {any} */ ...rest
  ) =>
    probes.has(f)
      ? ts.createSourceFile(f, probes.get(f), lang)
      : getSourceFile.call(host, f, lang, ...rest);
  return host;
}

/**
 * Every disagreement between a hook or function doc and its export, as
 * `{file, name, issue, detail}`.
 */
export async function signatureFindings() {
  const docs = await signatureDocs();
  const options = {
    strict: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    customConditions: ['source'],
    target: ts.ScriptTarget.ES2022,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
    jsx: ts.JsxEmit.ReactJSX,
    allowJs: true,
    checkJs: false,
  };
  /** @type {Map<string, string>} */
  const probes = new Map();
  docs.forEach((d, i) => {
    d.probe = path.join(APP, '__doc_signature_probes__', `s${i}.ts`);
    probes.set(
      d.probe,
      `import {${d.name}} from '${d.spec}';\nexport const probe = ${d.name};\n`,
    );
  });
  const program = ts.createProgram(
    docs.map(d => d.probe),
    options,
    memoryHost(probes, options),
  );
  const checker = program.getTypeChecker();
  /** @param {any} decl */
  const inPackage = decl =>
    path
      .relative(REPO, decl.getSourceFile().fileName)
      .split(path.sep)
      .join('/')
      .startsWith('packages/');
  const findings = [];
  for (const d of docs) {
    const sf = program.getSourceFile(d.probe);
    /** @param {string} issue @param {string} detail */
    const add = (issue, detail) =>
      findings.push({file: d.file, name: d.name, issue, detail});
    const diagnostics = ts
      .getPreEmitDiagnostics(program, sf)
      .map((/** @type {any} */ x) =>
        ts.flattenDiagnosticMessageText(x.messageText, ' '),
      );
    if (diagnostics.length) {
      add('unresolved', diagnostics.join(' | '));
      continue;
    }
    const decl = sf.statements[1].declarationList.declarations[0];
    const sigs = checker
      .getTypeAtLocation(decl.initializer)
      .getCallSignatures();
    if (!sigs.length) {
      add('not_callable', `${d.name} has no call signature`);
      continue;
    }
    // An overloaded export is held to the overload its doc describes best,
    // and a documented param is in the code when any overload has it.
    // Returns are held to the kept overload alone.
    const perSig = sigs.map((/** @type {any} */ sig) =>
      compareSignature(d, sig, decl, checker, inPackage),
    );
    const best = perSig.reduce((a, b) => (b.length < a.length ? b : a));
    for (const [issue, detail] of best) {
      const elsewhere =
        issue === 'not_in_code' &&
        detail.startsWith('documented param ') &&
        perSig.some(found => !found.some(f => f[1] === detail));
      if (!elsewhere) add(issue, detail);
    }
  }
  return {docs: docs.length, findings};
}

/**
 * @param {any} d
 * @param {any} sig
 * @param {any} decl
 * @param {any} checker
 * @param {(decl: any) => boolean} inPackage
 * @returns {Array<[string, string]>}
 */
function compareSignature(d, sig, decl, checker, inPackage) {
  /** @type {Array<[string, string]>} */
  const out = [];
  const params = sig.parameters;
  const topNames = d.params.map((/** @type {any} */ p) =>
    String(p.name ?? '')
      .split('.')[0]
      .replace(/\?$/, '')
      .replace(/^\.\.\./, ''),
  );
  const typeOf = (/** @type {any} */ sym) =>
    checker.getTypeOfSymbolAtLocation(sym, decl);
  /** @param {any} p */
  const isOptionalParam = p => {
    const pd = p.valueDeclaration;
    if (pd && ts.isParameter(pd) && checker.isOptionalParameter(pd))
      return true;
    // A JSDoc `@overload` declares its parameters with `@param` tags, where
    // `[name]` marks an optional one.
    if (pd && ts.isJSDocParameterTag(pd) && pd.isBracketed) return true;
    return Boolean(
      (pd && (pd.questionToken || pd.initializer || pd.dotDotDotToken)) ||
      p.flags & ts.SymbolFlags.Optional,
    );
  };
  /** @param {any} t */
  const propsOf = t => {
    const nn = checker.getNonNullableType(t);
    const parts = nn.isUnion() ? nn.types : [nn];
    const map = new Map();
    for (const part of parts) {
      for (const pr of checker.getPropertiesOfType(
        checker.getApparentType(part),
      )) {
        const prev = map.get(pr.getName());
        const optional =
          Boolean(pr.flags & ts.SymbolFlags.Optional) ||
          (parts.length > 1 &&
            !parts.every((/** @type {any} */ pt) =>
              checker.getPropertyOfType(
                checker.getApparentType(pt),
                pr.getName(),
              ),
            ));
        map.set(pr.getName(), {
          sym: pr,
          optional: prev ? prev.optional || optional : optional,
        });
      }
    }
    return map;
  };
  // A doc names a destructured parameter by its role (`options`) where the
  // code has another name: match it to the parameter at its position.
  const alias = new Map();
  if (d.paramsFrom === 'params') {
    const order = [...new Set(topNames.filter(Boolean))];
    order.forEach((n, i) => {
      if (
        !params.some((/** @type {any} */ p) => p.getName() === n) &&
        params[i] &&
        !order.includes(params[i].getName())
      ) {
        alias.set(n, params[i].getName());
      }
    });
  }
  const singleObject =
    params.length >= 1 &&
    (d.paramsFrom === 'props' ||
      !topNames.some(
        (/** @type {string} */ n) =>
          params.some((/** @type {any} */ p) => p.getName() === n) ||
          alias.has(n),
      ));
  const objParam = singleObject ? params[0] : null;
  const objProps = objParam ? propsOf(typeOf(objParam)) : null;
  const documented = new Set();
  // An options parameter documented as another component's props type is
  // described by that component's docs, not enumerated here.
  const enumerated = new Set();
  const entries = d.params.flatMap((/** @type {any} */ p) =>
    String(p.name ?? '').includes(',')
      ? String(p.name)
          .split(',')
          .map(n => ({...p, name: n.trim()}))
      : [p],
  );
  for (const p of entries) {
    const raw = String(p.name ?? '');
    if (!raw) continue;
    const head = raw
      .replace(/^\.\.\./, '')
      .replace(/\?/g, '')
      .split('.')[0];
    const parts = (alias.has(head) ? raw.replace(head, alias.get(head)) : raw)
      .replace(/^\.\.\./, '')
      .replace(/\?/g, '')
      .split('.');
    if (parts.at(-1) === '*') {
      documented.add(parts[0]);
      enumerated.add(parts[0]);
      continue;
    }
    if (parts.length === 1 && /Props\b/.test(p.type ?? ''))
      enumerated.add(parts[0]);
    let target = null;
    let optional = false;
    const pos = params.find((/** @type {any} */ x) => x.getName() === parts[0]);
    if (pos) {
      target = pos;
      optional = isOptionalParam(pos);
      let t = typeOf(pos);
      for (const part of parts.slice(1)) {
        const pr = propsOf(t).get(part);
        if (!pr) {
          target = null;
          break;
        }
        target = pr.sym;
        optional = pr.optional;
        t = typeOf(pr.sym);
      }
      documented.add(parts[0]);
    } else if (objProps?.has(parts[0])) {
      let pr = objProps.get(parts[0]);
      target = pr.sym;
      optional = pr.optional;
      let t = typeOf(pr.sym);
      for (const part of parts.slice(1)) {
        pr = propsOf(t).get(part);
        if (!pr) {
          target = null;
          break;
        }
        target = pr.sym;
        optional = pr.optional;
        t = typeOf(pr.sym);
      }
      documented.add(`.${parts[0]}`);
    }
    if (!target && !pos && parts.length === 1) {
      // A doc that flattens an options object lists its fields as params.
      for (const prm of params) {
        const m = propsOf(typeOf(prm));
        if (m.has(parts[0])) {
          target = m.get(parts[0]).sym;
          optional = m.get(parts[0]).optional;
          documented.add(`.${parts[0]}`);
          documented.add(prm.getName());
          break;
        }
      }
    }
    if (!target) {
      out.push([
        'not_in_code',
        `documented param '${raw}' is not a parameter or field of ${d.name}`,
      ]);
      continue;
    }
    const docRequired = p.required === true;
    if (
      docRequired === optional &&
      !(p.required === undefined && !optional && parts.length > 1)
    ) {
      out.push([
        'required',
        `'${raw}': doc required=${p.required ?? '(unset)'}, the signature makes it ${optional ? 'optional' : 'required'}`,
      ]);
    }
  }
  const ownEntry = new Set(
    entries.map((/** @type {any} */ p) =>
      String(p.name ?? '')
        .replace(/^\.\.\./, '')
        .replace(/\?/g, ''),
    ),
  );
  for (const p of params) {
    if (singleObject && p === objParam) continue;
    if (!documented.has(p.getName())) {
      out.push(['not_in_doc', `parameter '${p.getName()}' is not documented`]);
    } else if (
      !isOptionalParam(p) &&
      !ownEntry.has(p.getName()) &&
      !alias.size
    ) {
      // Documented only through its fields, a required parameter reads as
      // optional.
      out.push([
        'required',
        `parameter '${p.getName()}' is required; only its fields are documented`,
      ]);
    }
  }
  if (objProps && !enumerated.has(objParam.getName())) {
    for (const [n, pr] of objProps) {
      if (!(pr.sym.declarations ?? []).some(inPackage)) continue;
      if (!documented.has(`.${n}`)) {
        out.push([
          'not_in_doc',
          `options property '${objParam.getName()}.${n}' is not documented`,
        ]);
      }
    }
  }
  let ret = checker.getReturnTypeOfSignature(sig);
  ret = checker.getAwaitedType?.(ret) ?? ret;
  const named = d.returns.filter((/** @type {any} */ r) => r.name);
  const nn = checker.getNonNullableType(ret);
  const objectReturn =
    !(
      nn.flags &
      (ts.TypeFlags.StringLike |
        ts.TypeFlags.NumberLike |
        ts.TypeFlags.BooleanLike |
        ts.TypeFlags.Void |
        ts.TypeFlags.Undefined)
    ) &&
    nn.getCallSignatures().length === 0 &&
    !checker.isArrayType?.(ret) &&
    !checker.isTupleType?.(ret);
  if (named.length && objectReturn) {
    const rp = propsOf(ret);
    const names = new Set(
      named.map((/** @type {any} */ r) => String(r.name).split('.')[0]),
    );
    if (!(named.length === 1 && !rp.has(String(named[0].name).split('.')[0]))) {
      for (const r of named) {
        if (!rp.has(String(r.name).split('.')[0])) {
          out.push([
            'not_in_code',
            `documented return '${r.name}' is not a property of the return type`,
          ]);
        }
      }
      for (const [n, pr] of rp) {
        if (!(pr.sym.declarations ?? []).some(inPackage)) continue;
        if (!names.has(n))
          out.push(['not_in_doc', `return property '${n}' is not documented`]);
      }
    }
  }
  if (d.signature) {
    const docParams = signatureParamNames(d.signature);
    const real = params.map((/** @type {any} */ p) => p.getName());
    const same =
      real.length === docParams.length &&
      real.every((n, k) => n === docParams[k] || /^__\d+$/.test(n));
    if (!same) {
      out.push([
        'signature',
        `the printed signature names (${docParams.join(', ')}); the code takes (${real.join(', ')})`,
      ]);
    }
  }
  return out;
}

/**
 * The top-level parameter names of a printed signature: commas inside
 * braces, brackets, parentheses or angle brackets do not split.
 * @param {string} signature
 * @returns {string[]}
 */
function signatureParamNames(signature) {
  let depth = 0;
  let inner = '';
  for (let k = signature.indexOf('(') + 1; k < signature.length; k++) {
    const ch = signature[k];
    if (ch === ')' && depth === 0) break;
    if ('{[(<'.includes(ch)) depth++;
    // The `>` of an arrow (`=>`) closes nothing.
    if ('}])>'.includes(ch) && !(ch === '>' && signature[k - 1] === '=')) {
      depth--;
    }
    inner += ch;
  }
  const parts = [];
  let cur = '';
  depth = 0;
  for (const [k, ch] of [...inner].entries()) {
    if ('{[(<'.includes(ch)) depth++;
    if ('}])>'.includes(ch) && !(ch === '>' && inner[k - 1] === '=')) depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) parts.push(cur);
  return parts
    .map(s =>
      s
        .trim()
        .split(/[?:]/)[0]
        .replace(/^\.\.\./, ''),
    )
    .filter(Boolean);
}
