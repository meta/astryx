// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file statusRoleDefaults.ts
 * @input Theme tokens, theme-local tokens, resolved adaptation rules
 * @output The root status roles a theme leaves unset, in one canonical order,
 *   and the token cascade and adaptation match-set helpers the generator reuses
 * @position Shared by token resolution (tokens.ts) and the theme-rule
 *   generator (generateThemeRules.ts)
 *
 * Token resolution imports this module, not the generator, so a first load
 * that resolves tokens does not include the generator.
 */

import type {ResolvedThemeAdaptationRule} from './themeAdaptations';
import {deriveStatusRoleTokens} from './statusRoleDerivation';
import {colorDefaults} from './tokens.stylex';
import {
  analyzeDeclarationValue,
  canonicalizeDeclarationName,
  substituteVarReferences,
} from './declarationBoundary';

/**
 * Public tokens whose value follows another public token where a theme sets
 * the source: the status roles, `--duration-exit`, `--radius-chat` and
 * `--color-border-control`. StyleX owns the
 * document defaults. A theme that authors a source repeats its omitted token
 * at the theme root so nested Theme regions bind the alias locally without
 * changing authored-token metadata.
 *
 * Conditional scopes repeat an omitted alias only when the source changes on
 * that scope. Explicit adaptation role writes are replayed after generated
 * aliases (and on media descendants) so authored role precedence survives
 * overlapping conditions without disabling the alias in non-matching states.
 */
export const SCOPED_REFERENCE_DEFAULTS: ReadonlyArray<
  readonly [role: string, source: string]
> = [
  ['--color-text-info', '--color-text-blue'],
  ['--color-text-success', '--color-text-green'],
  ['--color-text-warning', '--color-text-yellow'],
  ['--color-text-error', '--color-text-red'],
  ['--color-on-info-muted', '--color-text-blue'],
  ['--color-on-success-muted', '--color-text-green'],
  ['--color-on-warning-muted', '--color-text-yellow'],
  ['--color-on-error-muted', '--color-text-red'],
  // Icon and border roles follow the text role, set or derived.
  ['--color-icon-info', '--color-text-info'],
  ['--color-icon-success', '--color-text-success'],
  ['--color-icon-warning', '--color-text-warning'],
  ['--color-icon-error', '--color-text-error'],
  ['--color-border-info', '--color-text-info'],
  ['--color-border-success', '--color-text-success'],
  ['--color-border-warning', '--color-text-warning'],
  ['--color-border-error', '--color-text-error'],
  ['--duration-exit', '--duration-fast'],
  ['--radius-chat', '--radius-container'],
  // Core's control edge is its own value, but a theme that sets its border
  // and no control edge gets a control edge that matches its border.
  ['--color-border-control', '--color-border'],
];

const STATUS_ROLE_ORDER = new Map(
  SCOPED_REFERENCE_DEFAULTS.map(([role], index) => [role, index]),
);

type TokenValues = Record<string, unknown>;

export function stringifyTokenValue(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  // Preserve the exact JavaScript interpolation behavior legacy themes received
  // before declaration analysis accepted non-string token values.
  return String(value);
}

interface TokenCascadeState {
  values: TokenValues;
  important: Set<string>;
}

export function assignTokenCascade(
  state: TokenCascadeState,
  ...tokenSets: ReadonlyArray<TokenValues | undefined>
): void {
  for (const tokens of tokenSets) {
    for (const [rawToken, rawValue] of Object.entries(tokens ?? {})) {
      if (rawValue === undefined) {
        continue;
      }
      const token = canonicalizeDeclarationName(rawToken);
      const value = stringifyTokenValue(rawValue);
      const analysis = analyzeDeclarationValue(value);
      // Match joinDeclarations: declarations that cannot be emitted never
      // participate in the browser cascade this safety model validates.
      if (token === null || analysis.reason !== null) {
        continue;
      }
      if (state.important.has(token) && !analysis.important) {
        continue;
      }
      state.values[token] = value;
      if (analysis.important) {
        state.important.add(token);
      } else {
        state.important.delete(token);
      }
    }
  }
}

export function createTokenCascade(
  ...tokenSets: ReadonlyArray<TokenValues | undefined>
): TokenCascadeState {
  const state: TokenCascadeState = {values: {}, important: new Set()};
  assignTokenCascade(state, ...tokenSets);
  return state;
}

/** Check whether one candidate value closes a cycle through its own role. */
export function tokenValuesWouldHaveCycleWithValue(
  tokens: TokenValues,
  relevantToken: string,
  candidateValue: string,
): boolean {
  const stack = [...analyzeDeclarationValue(candidateValue).references];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const token = stack.pop();
    if (token === undefined) {
      continue;
    }
    if (token === relevantToken) {
      return true;
    }
    if (
      visited.has(token) ||
      !Object.prototype.hasOwnProperty.call(tokens, token)
    ) {
      continue;
    }
    visited.add(token);
    for (const reference of analyzeDeclarationValue(
      stringifyTokenValue(tokens[token]),
    ).references) {
      if (
        reference === relevantToken ||
        Object.prototype.hasOwnProperty.call(tokens, reference)
      ) {
        stack.push(reference);
      }
    }
  }
  return false;
}

const WIDTH_CELL_RANK = {
  sm: 1,
  md: 2,
  lg: 3,
  xl: 4,
  '2xl': 5,
} as const;

function adaptationConditionMatchesCell(
  condition: ResolvedThemeAdaptationRule['when'],
  widthRank: number,
  pointer: 'coarse' | 'fine' | 'none',
  contrast: 'more' | 'less' | 'no-preference' | 'custom',
  motion: 'reduce' | 'no-preference',
): boolean {
  const from = condition.width?.from;
  if (from !== undefined && widthRank < WIDTH_CELL_RANK[from]) {
    return false;
  }
  const below = condition.width?.below;
  if (below !== undefined && widthRank >= WIDTH_CELL_RANK[below]) {
    return false;
  }
  return (
    (condition.pointer === undefined || condition.pointer === pointer) &&
    (condition.contrast === undefined || condition.contrast === contrast) &&
    (condition.motion === undefined || condition.motion === motion)
  );
}

const REACHABLE_MATCH_SET_CACHE = new WeakMap<
  ReadonlyArray<ResolvedThemeAdaptationRule>,
  number[][]
>();

/** Every reachable ordered adaptation-rule match set, including the root. */
export function reachableAdaptationMatchSets(
  rules: ReadonlyArray<ResolvedThemeAdaptationRule>,
): number[][] {
  const cached = REACHABLE_MATCH_SET_CACHE.get(rules);
  if (cached !== undefined) {
    return cached;
  }
  const matchSets = new Map<string, number[]>();
  for (let widthRank = 0; widthRank <= 5; widthRank++) {
    for (const pointer of ['coarse', 'fine', 'none'] as const) {
      for (const contrast of [
        'more',
        'less',
        'no-preference',
        'custom',
      ] as const) {
        for (const motion of ['reduce', 'no-preference'] as const) {
          const indexes = rules.flatMap((rule, index) =>
            adaptationConditionMatchesCell(
              rule.when,
              widthRank,
              pointer,
              contrast,
              motion,
            )
              ? [index]
              : [],
          );
          matchSets.set(indexes.join(','), indexes);
        }
      }
    }
  }
  const reachable = [...matchSets.values()];
  REACHABLE_MATCH_SET_CACHE.set(rules, reachable);
  return reachable;
}

export function effectiveAdaptationTokenValues(
  rootTokens: Record<string, string>,
  rootLocalTokens: Record<string, string> | undefined,
  rootAliases: ReadonlyArray<readonly [string, string]>,
  rules: ReadonlyArray<ResolvedThemeAdaptationRule>,
  matchingRuleIndexes: ReadonlyArray<number>,
  conditionalAliases: ReadonlyArray<
    ReadonlyArray<readonly [string, string]>
  > = [],
): TokenValues {
  const effective = createTokenCascade(
    rootTokens,
    Object.fromEntries(rootAliases),
    rootLocalTokens,
  );
  for (const index of matchingRuleIndexes) {
    const rule = rules[index];
    assignTokenCascade(
      effective,
      rule.tokens,
      Object.fromEntries(conditionalAliases[index] ?? []),
      rule.localTokens,
    );
  }
  // Emission replays authored roles after every ordinary adaptation block so
  // an explicit role beats aliases from any later overlapping rule.
  for (const index of matchingRuleIndexes) {
    assignTokenCascade(
      effective,
      Object.fromEntries(authoredStatusRoleEntries(rules[index].tokens)),
    );
  }
  return effective.values;
}

/** Root status roles a theme leaves unset: derived values and source aliases. */
export function generatedScopedStatusRoleDefaults(
  tokens: Record<string, string>,
  localTokens: Record<string, string> = {},
  rules: ReadonlyArray<ResolvedThemeAdaptationRule> = [],
): [string, string][] {
  // Roles the theme leaves unset come from its own surfaces first. The
  // aliases below count them as set, so icon and border roles follow a
  // derived text role.
  const entries: [string, string][] = deriveStatusRoleTokens(
    tokens,
    localTokens,
  );
  const authoredRoot = createTokenCascade(
    tokens,
    Object.fromEntries(entries),
    localTokens,
  ).values;
  const states = reachableAdaptationMatchSets(rules).map(indexes => ({
    indexes,
    values: effectiveAdaptationTokenValues(
      tokens,
      localTokens,
      entries,
      rules,
      indexes,
    ),
  }));

  for (const [role, source] of SCOPED_REFERENCE_DEFAULTS) {
    const alias = `var(${source})`;
    if (
      authoredRoot[role] !== undefined ||
      (authoredRoot[source] === undefined &&
        !entries.some(([emitted]) => emitted === source))
    ) {
      continue;
    }
    // Each adaptation rule writes its own control edge
    // (controlEdgeRuleWrites), so the control edge's root alias only needs
    // the root itself to be free of a cycle.
    const isSafe =
      role === CONTROL_EDGE
        ? !tokenValuesWouldHaveCycleWithValue(authoredRoot, role, alias)
        : states.every(
            ({values}) =>
              values[role] !== undefined ||
              !tokenValuesWouldHaveCycleWithValue(values, role, alias),
          );
    if (isSafe) {
      entries.push([role, alias]);
      for (const {values} of states) {
        if (values[role] === undefined) {
          values[role] = alias;
        }
      }
    }
  }
  // One canonical order whether a role is derived or aliased, so themes that
  // differ only in which roles needed computing still emit comparable rules.
  return entries.sort(
    ([a], [b]) =>
      (STATUS_ROLE_ORDER.get(a) ?? 0) - (STATUS_ROLE_ORDER.get(b) ?? 0),
  );
}

export function authoredStatusRoleEntries(
  tokens: Record<string, string>,
): [string, string][] {
  const canonicalTokens = createTokenCascade(tokens).values;
  return SCOPED_REFERENCE_DEFAULTS.flatMap(([role]) => {
    const value = canonicalTokens[role];
    return value === undefined ? [] : [[role, stringifyTokenValue(value)]];
  });
}

const CONTROL_EDGE = '--color-border-control';
const CONTROL_EDGE_ALIAS = 'var(--color-border)';

/**
 * Whether `--color-border` in these values reaches `--color-border-control`
 * through any chain of references. Deriving the control edge from such a
 * border is a cycle.
 */
export function borderReachesControlEdge(values: TokenValues): boolean {
  return (
    values['--color-border'] !== undefined &&
    tokenValuesWouldHaveCycleWithValue(values, CONTROL_EDGE, CONTROL_EDGE_ALIAS)
  );
}

/** An authored token value as theme resolution writes it. */
// SYNC: resolveThemeValues.ts (resolveTokenValue) writes a tuple this way.
export function authoredTokenText(value: unknown): string {
  return Array.isArray(value) && value.length === 2
    ? `light-dark(${String(value[0])}, ${String(value[1])})`
    : stringifyTokenValue(value);
}

/**
 * Whether a resolved theme's `--color-border-control` came from its color seed
 * (its own or one it extends) rather than from a token an author set. A seed
 * replaces an edge a base theme set, so the resolved edge is compared with the
 * authored one.
 */
export function hasGeneratedControlEdge(theme: {
  tokens?: Readonly<Record<string, string>>;
  __axes?: {color?: unknown};
  __inputTokens?: Readonly<Partial<Record<string, unknown>>>;
}): boolean {
  const resolved = theme.tokens?.[CONTROL_EDGE];
  const authored = theme.__inputTokens?.[CONTROL_EDGE];
  return (
    theme.__axes?.color != null &&
    resolved !== undefined &&
    (authored === undefined || authoredTokenText(authored) !== resolved)
  );
}

function substituteAll(
  values: TokenValues,
  value: string,
  seen: ReadonlySet<string> = new Set(),
): string {
  return substituteVarReferences(value, reference =>
    seen.has(reference) ||
    !Object.prototype.hasOwnProperty.call(values, reference)
      ? null
      : substituteAll(
          values,
          stringifyTokenValue(values[reference]),
          new Set([...seen, reference]),
        ),
  );
}

function referencedTokens(values: TokenValues, from: string): Set<string> {
  const reached = new Set<string>();
  const stack = [from];
  while (stack.length > 0) {
    const token = stack.pop();
    if (
      token === undefined ||
      reached.has(token) ||
      !Object.prototype.hasOwnProperty.call(values, token)
    ) {
      continue;
    }
    reached.add(token);
    stack.push(
      ...analyzeDeclarationValue(stringifyTokenValue(values[token])).references,
    );
  }
  return reached;
}

/**
 * The control edge each adaptation rule writes, by rule index. A rule that
 * sets the border, or a token the border reads, writes `var(--color-border)`,
 * unless its border could reach the control edge through any value the theme
 * root or any rule gives a token. Then it writes the theme root's edge as a
 * plain value (the root border's value with its references resolved, the
 * seed's computed edge, or `inherit` when the root has neither, or when that
 * value could itself reach the control edge). Where rules
 * match together, the edge in force is the latest one written, and its
 * border and every token after it take one of those values, so no generated
 * edge refers to itself. A rule that sets its own control edge, or a theme
 * root that sets one, needs none.
 */
export function controlEdgeRuleWrites(
  tokens: Record<string, string>,
  localTokens: Record<string, string> | undefined,
  rules: ReadonlyArray<ResolvedThemeAdaptationRule>,
  isRootEdgeGenerated: boolean,
): Map<number, string> {
  const writes = new Map<number, string>();
  const rootValues = createTokenCascade(tokens, {}, localTokens).values;
  const rootEdge = rootValues[CONTROL_EDGE];
  if (rules.length === 0 || (rootEdge !== undefined && !isRootEdgeGenerated)) {
    return writes;
  }
  const rootDerives =
    rootEdge === undefined &&
    rootValues['--color-border'] !== undefined &&
    !borderReachesControlEdge(rootValues);
  // The root border's value as the page reads it: its references resolved
  // through the theme root, then through Core's colour defaults.
  const rootEdgeValue = rootDerives
    ? substituteAll(
        {...colorDefaults, ...rootValues},
        stringifyTokenValue(rootValues['--color-border']),
      )
    : rootEdge !== undefined
      ? stringifyTokenValue(rootEdge)
      : 'inherit';
  const ruleValues = rules.map(
    rule => createTokenCascade(rule.tokens, rule.localTokens).values,
  );
  // Every value each token takes, at the root or in any rule.
  const anyValues = new Map<string, string[]>();
  for (const values of [rootValues, ...ruleValues]) {
    for (const [token, value] of Object.entries(values)) {
      anyValues.set(token, [
        ...(anyValues.get(token) ?? []),
        stringifyTokenValue(value),
      ]);
    }
  }
  const couldReachEdge = (borders: ReadonlyArray<string>): boolean => {
    const seen = new Set<string>();
    const stack = borders.flatMap(
      value => analyzeDeclarationValue(value).references,
    );
    while (stack.length > 0) {
      const token = stack.pop()!;
      if (token === CONTROL_EDGE) {
        return true;
      }
      if (seen.has(token)) {
        continue;
      }
      seen.add(token);
      for (const value of anyValues.get(token) ?? []) {
        stack.push(...analyzeDeclarationValue(value).references);
      }
    }
    return false;
  };
  ruleValues.forEach((own, index) => {
    if (own[CONTROL_EDGE] !== undefined) {
      return;
    }
    const values = effectiveAdaptationTokenValues(
      tokens,
      localTokens,
      [],
      rules,
      [index],
    );
    const chain = referencedTokens(values, '--color-border');
    if (!Object.keys(own).some(token => chain.has(token))) {
      return;
    }
    const borders =
      own['--color-border'] !== undefined
        ? [stringifyTokenValue(own['--color-border'])]
        : (anyValues.get('--color-border') ?? []);
    if (!couldReachEdge(borders)) {
      writes.set(index, CONTROL_EDGE_ALIAS);
      return;
    }
    // The root's edge can still read a token a rule sets; then the rule
    // inherits the edge instead.
    writes.set(
      index,
      couldReachEdge([rootEdgeValue]) ? 'inherit' : rootEdgeValue,
    );
  });
  return writes;
}
