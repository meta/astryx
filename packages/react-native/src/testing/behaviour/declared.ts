// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The contract revisions this package declares, for the behaviour cases' skip rule (a case whose contract revision is
 * newer than the build under test is skipped, never failed): read from the package's generated contracts.json, which
 * is itself generated from each spec's `REVISION` constant and each protocol's revision constant (the router's
 * `RouterStateRevision`, platform/contracts/protocols.json) and kept fresh by `check:generated`. One source for every
 * runner. Keyed `<kind>:<Name>` always, and `<Name>` where the name is unique (a case names its
 * `kind` only for a name that is both a view and a module).
 */
import {Platform} from 'react-native';
import manifest from '../../../contracts.json';

type ManifestRow = {
  readonly name: string;
  readonly kind: string;
  readonly revision: number;
  readonly revisions?: Readonly<Record<string, number>>;
};

/**
 * The declared table of a manifest's rows on one platform: a row's per-platform revision (`revisions[platform]`) where
 * it has them, so a contract a platform does not build is undeclared there (its cases skip); else its `revision`.
 */
export function declaredRevisions(
  contracts: Readonly<Record<string, ManifestRow>>,
  platform: string,
): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  const counts = new Map<string, number>();
  for (const row of Object.values(contracts))
    counts.set(row.name, (counts.get(row.name) ?? 0) + 1);
  for (const row of Object.values(contracts)) {
    const revision = row.revisions ? row.revisions[platform] : row.revision;
    if (revision === undefined) continue;
    out[`${row.kind}:${row.name}`] = revision;
    if (counts.get(row.name) === 1) out[row.name] = revision;
  }
  return out;
}

export const BEHAVIOUR_DECLARED: Readonly<Record<string, number>> =
  declaredRevisions(
    manifest.contracts as unknown as Record<string, ManifestRow>,
    Platform.OS,
  );
