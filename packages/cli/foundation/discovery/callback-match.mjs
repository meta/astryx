// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Judge a documented callback type against the one call signature the
 * code declares for the prop: bare `Function`, an untyped parameter, the
 * parameter count, and each parameter (a rest parameter only against a rest
 * parameter at its position; none after it) and the return type under
 * type-match.mjs. A documented function type with `| null` or `| undefined`
 * is read as that function type. The `Function` rule holds for any prop
 * whose type is a callback or a union of callbacks; the rest needs the prop's
 * one call signature (not a union of function types, variants that differ,
 * or several call signatures).
 * @input A documented type string, the prop's code reading, and the compiler.
 * @output A verdict, with the message for a mismatch.
 * @position Used by prop-drift.mjs when its caller sets `callbacks`.
 */

import {judgeType, parseType} from './type-match.mjs';

/**
 * @typedef {object} CallbackVerdict
 * @property {'match' | 'mismatch' | 'not_compared'} verdict
 * @property {string} [message] what differs, for a mismatch
 * @property {boolean} checked the doc writes a callback and the code declares
 *   one signature, so the signature's shape was checked
 */

/**
 * The documented type as a type node, without wrapping parentheses, or null
 * when the text is not one type.
 * @param {any} ts
 * @param {string} text
 */
function parseDocType(ts, text) {
  /** @param {any} n */
  const unwrap = n => {
    while (n && ts.isParenthesizedTypeNode(n)) n = n.type;
    return n;
  };
  const node = unwrap(parseType(ts, text));
  if (!node || !ts.isUnionTypeNode(node)) return node;
  /** @param {any} n @returns {any[]} */
  const flatten = n => {
    const inner = unwrap(n);
    return ts.isUnionTypeNode(inner) ? inner.types.flatMap(flatten) : [inner];
  };
  // `((value: string) => void) | undefined`, grouped or not, documents that
  // one callback.
  const members = flatten(node).filter(
    (/** @type {any} */ member) =>
      member.kind !== ts.SyntaxKind.UndefinedKeyword &&
      !(
        ts.isLiteralTypeNode(member) &&
        member.literal.kind === ts.SyntaxKind.NullKeyword
      ),
  );
  return members.length === 1 && ts.isFunctionTypeNode(members[0])
    ? members[0]
    : node;
}

/**
 * Whether a documented type is a callback type (`(…) => …`).
 * @param {any} ts
 * @param {string} text
 */
export function isCallbackText(ts, text) {
  const node = parseDocType(ts, text);
  return node != null && ts.isFunctionTypeNode(node);
}

/**
 * The one call signature every variant of the prop shares, or null. A variant
 * typed `never` (an overload that refuses the prop) is set aside; variants
 * that declare different signatures (`hasClear` widening `onChange`), a
 * union of function types, and a type with several call signatures give none.
 * @param {any} ts
 * @param {any} checker
 * @param {any[]} types the prop's type in each member of the props type
 */
function oneSignature(ts, checker, types) {
  /** @type {Map<string, any>} */
  const signatures = new Map();
  for (const type of types) {
    const live = checker.getNonNullableType(type);
    if (live.flags & ts.TypeFlags.Never) continue;
    // A union of function types has one merged signature whose parameters
    // are the intersection of each member's, which no doc writes.
    if (live.isUnion()) return null;
    const own = live.getCallSignatures();
    if (own.length !== 1) return null;
    // Variants that declare the same signature in two places give two type
    // objects; their printed signature is one.
    signatures.set(
      checker.signatureToString(
        own[0],
        undefined,
        ts.TypeFormatFlags.NoTruncation,
      ),
      own[0],
    );
  }
  return signatures.size === 1 ? [...signatures.values()][0] : null;
}

/**
 * @param {any} ts
 * @param {any} checker
 * @param {string} docType
 * @param {{types: () => any[], location: any}} code
 * @param {Record<string, unknown>} reading the project's null and optional rules
 * @returns {CallbackVerdict}
 */
export function judgeCallback(ts, checker, docType, code, reading) {
  const node = parseDocType(ts, docType);
  if (!node) return {verdict: 'not_compared', checked: false};
  const types = code.types();
  if (
    ts.isTypeReferenceNode(node) &&
    !node.typeArguments &&
    node.typeName.getText() === 'Function'
  ) {
    // Every variant's callback is better written out than `Function`.
    // A union TypeScript cannot call (members with incompatible overloads)
    // still holds only callbacks.
    const takesCalls = types.some(type => {
      const live = checker.getNonNullableType(type);
      const members = live.isUnion() ? live.types : [live];
      return members.every(
        (/** @type {any} */ member) => member.getCallSignatures().length > 0,
      );
    });
    return takesCalls
      ? {
          verdict: 'mismatch',
          checked: true,
          message:
            'is documented as Function; write its parameters and return type',
        }
      : {verdict: 'not_compared', checked: false};
  }
  const signature = oneSignature(ts, checker, types);
  if (!signature) return {verdict: 'not_compared', checked: false};
  if (!ts.isFunctionTypeNode(node))
    return {verdict: 'not_compared', checked: false};

  const writesThis = node.parameters.some(
    (/** @type {any} */ p) => p.name.getText() === 'this',
  );
  const docParams = node.parameters.filter(
    (/** @type {any} */ p) => p.name.getText() !== 'this',
  );
  const untyped = node.parameters.filter((/** @type {any} */ p) => !p.type);
  if (untyped.length > 0) {
    return {
      verdict: 'mismatch',
      checked: true,
      message: `documents ${untyped.map((/** @type {any} */ p) => `"${p.name.getText()}"`).join(', ')} with no type`,
    };
  }
  const codeParams = signature.getParameters();
  const declarationOf = (/** @type {any} */ symbol) => symbol.valueDeclaration;
  const isRest = (/** @type {any} */ declaration) =>
    Boolean(declaration?.dotDotDotToken);
  const isOptional = (/** @type {any} */ declaration) =>
    Boolean(declaration?.questionToken || declaration?.initializer);
  const anyRest =
    docParams.some(isRest) || codeParams.map(declarationOf).some(isRest);
  // A doc may leave out trailing parameters the code makes optional.
  const required = codeParams.filter(
    (/** @type {any} */ p) => !isOptional(declarationOf(p)),
  ).length;
  if (
    !anyRest &&
    (docParams.length > codeParams.length || docParams.length < required)
  ) {
    return {
      verdict: 'mismatch',
      checked: true,
      message: `documents ${docParams.length} parameter(s), but the code passes ${codeParams.length}`,
    };
  }

  const print = (/** @type {any} */ type, /** @type {any} */ at) =>
    checker.typeToString(
      type,
      at,
      ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType |
        ts.TypeFormatFlags.NoTruncation,
    );
  // A signature instantiated from a generic one (React's handler types)
  // has declaration text that names the type parameters, not its types.
  const instantiated = Boolean(signature.target);
  /** @type {Array<'match' | 'mismatch' | 'not_compared'>} */
  const verdicts = [];
  // Parts of the signature no rule here compares: a code parameter the doc
  // leaves out, a `this` on either side, type parameters on either side, and
  // a type predicate return. With any of them the callback is not a match.
  if (
    writesThis ||
    signature.thisParameter ||
    codeParams.length > docParams.length ||
    node.typeParameters?.length ||
    signature.typeParameters?.length ||
    (signature.target?.typeParameters?.length ?? 0) > 0 ||
    // Written (`v is string`) or inferred from the function's body.
    checker.getTypePredicateOfSignature(signature)
  ) {
    verdicts.push('not_compared');
  }
  /** @type {string[]} */
  const differences = [];
  docParams.forEach((/** @type {any} */ param, /** @type {number} */ index) => {
    const symbol = codeParams[index];
    const declaration = symbol && declarationOf(symbol);
    // A rest parameter pairs only with a rest parameter at the same
    // position; past a rest parameter on either side, positions no longer
    // pair.
    const restBefore =
      docParams.slice(0, index).some(isRest) ||
      codeParams.slice(0, index).map(declarationOf).some(isRest);
    if (!symbol || restBefore || isRest(param) !== isRest(declaration)) {
      verdicts.push('not_compared');
      return;
    }
    // Whether each side marks the parameter optional is not compared.
    if (isOptional(declaration) !== Boolean(param.questionToken)) {
      verdicts.push('not_compared');
    }
    const at = declaration ?? code.location;
    const type = checker.getTypeOfSymbolAtLocation(symbol, at);
    const verdict = judgeType(param.type.getText(), [type], {
      ts,
      checker,
      location: at,
      optional: isOptional(declaration) || Boolean(param.questionToken),
      ...reading,
      written: [
        ...(declaration?.type && !instantiated
          ? [[declaration.type.getText()]]
          : []),
        [print(type, at)],
      ],
    });
    verdicts.push(verdict);
    if (verdict === 'mismatch') {
      differences.push(
        `its parameter "${param.name.getText()}" as ${param.type.getText()}, but the code passes ${print(type, at)}`,
      );
    }
  });
  const returnType = signature.getReturnType();
  const returnAt = signature.declaration ?? code.location;
  const returnVerdict = judgeType(node.type.getText(), [returnType], {
    ts,
    checker,
    location: returnAt,
    optional: false,
    ...reading,
    written: [
      ...(signature.declaration?.type && !instantiated
        ? [[signature.declaration.type.getText()]]
        : []),
      [print(returnType, returnAt)],
    ],
  });
  verdicts.push(returnVerdict);
  if (returnVerdict === 'mismatch') {
    differences.push(
      `its return as ${node.type.getText()}, but the code takes ${print(returnType, returnAt)}`,
    );
  }
  if (differences.length > 0) {
    return {
      verdict: 'mismatch',
      checked: true,
      message: `documents ${differences.join('; ')}`,
    };
  }
  // The signature's shape (parameter names typed, their count) is checked
  // even when no type in it can be judged exactly.
  return {
    verdict: verdicts.every(v => v === 'match') ? 'match' : 'not_compared',
    checked: true,
  };
}
