# Pull requests: one primary intent

A pull request should make one reviewable change for one reason. Choose the template that matches its primary intent; supporting tests and docs belong with that intent, but unrelated API, visual, layout, behavior, or policy changes do not.

GitHub uses the default template automatically. To choose another, add `?template=<file>.md` to the new-pull-request URL, or copy the matching file from `.github/PULL_REQUEST_TEMPLATE/` into the description.

Any pull request that creates or changes a knowledge record — a `docs/specs/<id>/spec.md`, a family, design, theme, or architecture record, or a component or module record under `docs/specs/components/` — reports the results of the rubric in [Writing specification records](spec-writing.md) in its description, whichever template it uses. `specification.md` carries the `## Writing rubric results` section; copy it into another template when that pull request also touches a record.

| Primary intent                                       | Template           | Minimum evidence                                                                                                                 |
| ---------------------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Restore broken behavior                              | `bug-fix.md`       | reproduction, expected authority, before/after result, unchanged representative path                                             |
| Correct or intentionally change appearance           | `visual-update.md` | current visual authority or owner decision, real-browser before/after pixels, relevant state matrix                              |
| Add a capability                                     | `new-feature.md`   | user need, current specification, complete public delta, behavior and compatibility evidence                                     |
| Correct contributor or consumer documentation        | `documentation.md` | reader impact, source of truth, rendered or generated result                                                                     |
| Record a durable decision                            | `specification.md` | exact unresolved claim, existing authority searched, decision, rejected alternatives, explicit non-goals, writing rubric results |
| Change tooling, tests, CI, or repository maintenance | `maintenance.md`   | operational problem, failure proof, success proof, unchanged product behavior                                                    |
| Anything else                                        | `other.md`         | primary intent, user or maintainer impact, authority, evidence                                                                   |

## Explain only what authority does not already say

The pull request and current records are the first source for context. Do not copy
them into another summary. Fill only what is missing:

- Trace the problem through three why questions: why it occurs, why it harms the
  affected task, and why that harm matters.
- Map the proposed solution and every primary or supporting delta back to that
  problem. Remove or split a tagalong that does not clearly contribute.
- State who is affected, in what supported state, and what behavior the change
  enables or prevents.
- When public API changes, show representative before and after callsites,
  defaults and compatibility, and every additional decision the caller must make.

These explanations help reviewers apply current authority; they do not create it.
Product behavior remains owned by the applicable current component, module,
family, design, theme, architecture, or system record. API caller burden follows
`spec:AST-002`.

Reviews also load any `current` cross-cutting claims whose machine-readable global
route matches the change's semantic triggers. The direct component, module, or
family owner still resolves the exact delta first; a global route contributes only
its listed claim and never grants authority to the rest of that record. Review
receipts identify the matched record, claim, trigger, and reason.

## Keep the intent atomic

Before requesting review, partition every observable delta:

- **Primary:** the reason this pull request exists.
- **Supporting:** evidence or documentation required to make the primary change complete.
- **Tagalong:** independently removable behavior, visual, API, layout, policy, or cleanup.

Remove or split tagalongs. A bug fix does not become a feature because a nearby affordance could also improve. A feature does not absorb unrelated cleanup because the same file is open.

## Reviews contract scope; they do not expand it

The opening primary intent sets the scope ceiling. The first submitted
implementation is a baseline for detecting later review-driven growth, not approval
for its tagalongs. A review request may make that intent correct and safe, require
evidence it needs, or remove/split a delta already in the pull request. It must not make a narrow
change absorb adjacent policy, migrations, sibling conformance, new API, or cleanup
merely because review discovered them.

If an earlier review caused the pull request to grow, the next pass should unwind or
split those additions rather than treating them as the new primary intent. Broader
work stays only when the original change cannot be correct or safe without it; then
request the smallest safe correction or a narrower mechanism.

Each finding names its cause against the base: introduced when this pull request
creates or worsens it, pre-existing when the head leaves it as the base had it, or
depends on an open decision. Only an introduced finding blocks. A pre-existing
finding becomes a follow-up with an owner, and a finding that depends on an open
decision waits for it. When an open ruling decides the pull request, the review asks
that one ruling first and names the owner group that decides it. A re-review
reports what grew since the first submitted implementation, asks to split growth
beyond the intent, and after three generations at changed heads that still find a
blocking item escalates to the owner instead of adding findings, keeping each open
item's remedy (`architecture:knowledge-contracts` INV15, DEC-29). A failing contrast
check shows each rendered use of the failing pair at the head, and at the base when
it exists there, in each colour mode the theme draws, with its cause, or that
another cue carries it.

## Use specifications last, not first

Review should produce the smallest ideal change that can land:

1. Apply current component, module, family, design, theme, architecture, and system authority to each delta.
2. If a delta violates current authority, conform or remove it. Do not propose changing the specification merely to rescue the implementation.
3. If a delta is unsettled but separable, remove or split it and keep reviewing the primary intent, except an undeclared public API row, which goes to human review for an owner's decision rather than being removed or split (`architecture:knowledge-contracts` change coupling step 6).
4. Propose a specification only for a surviving, intentional durable decision the team wants to pursue.

A current record governs only its explicit claims inside its ownership boundary. It does not imply that the whole named component or module is fully specified.

## Visual corrections

A visual change does not automatically need a new specification. It may proceed as a correction when current component, family, design, theme, or objective accessibility authority already settles the exact outcome. Show that authority and verify the affected state with real-browser pixels, plus representative unchanged states.

For routine component-local or module-local intent, cite and reuse an existing
`DD` row when one applies. A team DESIGNOWNER may amend or add the optional
`Design decisions` table in the component/module spec in the same atomic
appearance-only pull request as the pixels and evidence. Add a row only for
stable intent a future redesign must reconsider; exact pixel tuning stays in
code and evidence, and shared or cross-component rules stay in `docs/design/`.

External contributors keep the normal contribution flow and are never asked to
author specifications. If authority is missing, a maintainer records the owner
ruling. A human request supplies intent, but it becomes current committed
authority only after an owner approves its content.

A new visual representation, subjective direction, or interaction model remains a design decision. Put a shared decision in its own design specification; keep a durable component-local decision in the owning component/module table.

## Review evidence

[Knowledge contracts: review evidence placement](../architecture/knowledge-contracts.md#review-evidence-placement)
owns where one-off evidence lives and how cleanup preserves historical links.
Attach manual screenshots and their receipts to the pull request, or link a
public retained copy outside the implementation branch. A device or emulator
clip that a verification row needs is kept by the maintainers who checked it;
the pull request states it in text (device or emulator, browser, head, animation
scale or slow-device profile, result) and does not attach or link it
(`architecture:knowledge-contracts` INV22). A public video, when one is needed,
comes from CI's own artifacts. Keep reusable fixtures, accepted baselines, and
media used by public documentation in their owning source paths. Evidence
storage does not relax the matching template's evidence bar.

## Review your change before you ask for review

Review reads each pull request against the current records and the checklist
below. Run the same pass first. Each finding you fix before review saves a
review round.

### Run the pre-review report

```bash
pnpm review:pre                       # the working tree against origin/main
pnpm review:pre --base upstream/main  # a fork whose main remote is upstream
pnpm review:pre --head HEAD           # committed work only
pnpm review:pre --json                # the same report as JSON
```

The report reads only the local repository. It prints:

- each changed file and its class: record, owner-gated record, published
  package code, other package file, Lab, or repository;
- the current records that govern those files, and the claims that the files
  cite or that the added lines route;
- the global baseline claims that the linked components' review triggers route,
  read at the merge base;
- the churn: the files, added lines and removed lines a person wrote, as an
  observation, and whether the change merges into the base;
- whether the comment-provenance baseline still matches, checked as the lint
  job checks it when the change touches a file the baseline lists, the
  baseline, the rule or its tooling, the ESLint config, or an ignore file (in
  the working tree only, not with `--head`);
- the findings for items f and i to l, each with its file (and line, where it
  has one), the rule, and the fix;
- the checklist items that apply to this change, each with its reason.

The report is a lookup. The records decide acceptance, not the report. A
finding is a lead to check, not a verdict.

### Before you mark ready

```bash
pnpm preflight                       # the committed change against origin/main
pnpm preflight --base upstream/main  # a fork whose main remote is upstream
pnpm preflight --browser             # also the browser specs the change selects
pnpm preflight --quick               # minutes: the changed packages, files and tests alone
```

`pnpm preflight` runs `pnpm review:pre`, then the checks CI runs for this
change, scoped the way CI scopes them: the typecheck of the changed packages
and the packages that depend on them, ESLint on the changed files and Prettier on the changed TypeScript and Markdown files
and `pnpm check:repo`, the Vitest tests the change reaches in each project,
`pnpm check:knowledge` and `pnpm check:changesets`. With `--browser` it also
builds Storybook and runs the accessibility and Chromium interaction specs the
change selects. It prints one PASS, FAIL or SKIP line a check, the command of
each failing check, and "ready to flip" or "not ready: N"; it exits 1 when a
check fails. CI can run more for a change than preflight does (whole-repository
lint, the build tests, and the browser, visual, WebKit, accessibility and
docsite jobs), so a pass is a good sign, not CI's verdict. It checks committed work, as CI's test listers do: with uncommitted
changes it stops and exits 2. `--wrap <command>` (or `PREFLIGHT_WRAP`) runs each heavy step as
`<command> <build|test|knowledge> <step...>`, for a machine that limits heavy
jobs.

`--quick` runs `pnpm review:pre`, the typecheck of the changed packages alone,
ESLint on the changed files, `pnpm check:cli-structure` when the change touches
`packages/cli/` (CI runs it in its node tests), the changed test files alone,
`pnpm check:knowledge` and `pnpm check:changesets`, in minutes. It is not
CI-equivalent: it builds nothing, leaves out dependent packages, the tests the
change reaches through an import, and the guards, and it ends with "run `pnpm
preflight` before you flip" rather than "ready to flip". When every typecheck
error is a missing workspace build, the typecheck fails with "typecheck needs
built packages: run `pnpm build` (or `pnpm preflight` without --quick)", and the
run exits 1: a typecheck that cannot read its dependencies' types checked
nothing. A missing build is an unresolved import that a workspace package's
`exports` declares and whose types file is absent (such as
`@astryxdesign/core/utils` or `@astryxdesign/<package>/built` before a build), or
a relative `dist` path; an implicit-any error (TS7006, TS7031) in a file with
such an import counts with it. Any other TypeScript error fails the typecheck
with its own output: an undeclared subpath, an entry whose file exists, an
implicit-any error in another file, or any other error code.

Preflight is not a required step. It reproduces the pre-review checklist and
CI's checks; it does not reproduce a reviewer's judgment.

### Find the governing records by hand

| Command                                                                                                            | What it answers                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `pnpm specs:for <path>`                                                                                            | The records linked to one path, the specs that decided them, and the routed global claims |
| `pnpm specs:for --diff origin/main`                                                                                | The same for every changed file, with the claims that the added lines route first         |
| `node scripts/review-global-baselines.mjs --authority-commit <base-sha> --review-head <head-sha> --triggers <a,b>` | The current global claims for the review triggers, read at the merge base                 |
| `pnpm check:knowledge`                                                                                             | Whether records and templates are valid after you edit one                                |
| `git diff --name-only origin/main... \| node .github/scripts/change-scope.cjs --classify-paths`                    | Which changed paths are spec records, and which need a spec owner's approval              |

### Pre-review checklist

First apply the protocol above: one primary intent, no tagalongs, and
specifications last. Then check each item that the report lists. Item d applies
to every pull request. The report checks items i to l automatically (item j
in part, as it says), runs the comment-provenance baseline check for item f
when the change can make it stale, and lists each finding at its file and
line.

- **a. API delta.** A current record decides each added or changed row of the
  pull request's API delta, which the review bot posts at the start of its
  summary notes. The record is current at the merge base or changes in the
  same pull request. A row that no record decides goes to an owner for a
  decision; review does not ask you to remove it
  ([`architecture:public-component-api`](../architecture/public-component-api.md#boundaries-and-invariants)
  INV24 and INV25).
  A new internal module or hook that another component can import (a package
  `internal/` export, or a hook used outside the component that owns it) and
  that no record defines gets REQUEST_CHANGES:
  it needs an owner API decision, with the delta as usage, why it is needed,
  and why existing modules are not enough
  ([`architecture:knowledge-contracts`](../architecture/knowledge-contracts.md#contract-before-escalation)
  step 5 and DEC-22).
- **b. Behavior.** Each observable behavior change in a published package
  cites the current record and clause that settle it. If nothing changes
  behavior, write "No behavior change" in the description. A clause settles
  only what its text states. A clause that only names a prop, key, or slot, or
  a general baseline such as a WCAG level, does not settle the wording, default,
  fallback, or result that ships. Catalogs, Changesets, stories, and comments
  are not records. An unsettled behavior goes to an owner. Lab is not a stable
  public promise, so a Lab-only change skips this item
  ([Authority](../../AGENTS.md#authority);
  [`architecture:knowledge-contracts` contract before escalation](../architecture/knowledge-contracts.md#contract-before-escalation)).
- **c. Behavior props.** A prop that chooses how a component responds to input
  is named `<thing>Behavior` and takes a closed union of behavior names. Its
  name holds no input word (press, touch, tap, hover, mouse, click) when its
  values can name the behavior. One behavior is one prop. When the behavior
  differs by device, the prop offers `'adaptive'` or `'adaptive-<target>'`. A
  new behavior prop defaults to the shipped behavior. An `is…` or `has…`
  boolean names only a true on/off
  ([`architecture:public-component-api`](../architecture/public-component-api.md#boundaries-and-invariants)
  INV2 and INV3).
- **d. Public boundary.** No internal or private context in source, tests,
  fixtures, Changesets, commit messages, branch names, or pull request text
  ([Public repository boundary](#public-repository-boundary)).
- **e. New public hook.** Each public hook has a minimal, runnable example: a
  live template block that names the hook in `exampleFor` or `alsoExampleFor`.
  A public hook is a hook that a package exports from a published entry point,
  so a new hook export makes one. Motion and gesture
  hooks count. A public hook without a conforming example is a docs gap that an
  issue tracks
  ([`architecture:knowledge-contracts`](../architecture/knowledge-contracts.md#consumer-docs)
  INV28 and DEC-16).
- **f. Comments.** New or changed comments in `packages/*/src/**`, Lab
  included, explain only a reason, a constraint, an invariant, or a platform
  quirk. They do not narrate the code, restate names, or cite pull requests,
  issues, dates, or records. They follow ASD-STE100 Simplified Technical
  English: at most 20 words in an instruction and 25 in a description, one
  topic per sentence, and active voice. A file header stays within about 12
  lines
  ([`architecture:knowledge-contracts`](../architecture/knowledge-contracts.md#source-comments)
  INV29).
- **g. Records.** A change to an owner-gated path waits on `review-required`
  until a spec owner approves its spec content, with `/approve-spec <sha>` or an
  approving review. An engineering owner may approve their own pull request
  with `/approve-spec`
  ([`architecture:knowledge-contracts`](../architecture/knowledge-contracts.md#dec-27--an-engineering-owners-own-approval-settles-their-spec)
  DEC-27). Base merges, rebases, and commits to other paths keep that
  approval. A later change to the approved spec text resets it
  ([`architecture:knowledge-contracts`](../architecture/knowledge-contracts.md#dec-14--one-owner-approval-binds-a-pull-requests-spec-content)
  DEC-14). The description also reports `## Writing rubric results`
  ([Writing specification records](spec-writing.md)).
- **h. Churn (observation).** The report shows the pull request's churn: the
  files, added lines and removed lines a person wrote, without lockfiles,
  snapshots, or generated files. When the review bot's summary notes show size,
  they show this churn. In review, churn is an observation, never a finding, and
  size alone is never a reason to split. A large churn is a smell: read the change for a
  second intent or a tagalong, and split only for that. For a stacked pull
  request, pass `--base` the branch below it, so the churn covers only its own
  lines.
- **i. Shared owners (automatic).** In Core source, an added resize observer,
  document or window listener, module-level warn-once set, or parent walk
  across shadow roots is a finding: call `observeResize`,
  `subscribeInput`, `useDevWarning`, or `parentAcrossShadow`
  ([`architecture:react-component-runtime`](../architecture/react-component-runtime.md#boundaries-and-invariants)
  INV16).
- **j. Every Effect the change adds.** For each `useEffect`, `useLayoutEffect`, `useInsertionEffect` or `useIsomorphicLayoutEffect` that a pull request adds in a Core or Lab source file, suggest the callback, ref callback or CSS route that removes it, and allow it only when no other way works (`architecture:react-component-runtime` INV2, INV3, INV3a, INV16). The owner, 2026-12-05 22:04 PT: "Tell codebunny it needs to review against all effects find suggestions that don’t need it and only allow it if there’s no other way read the spec"; and 23:40 PT: "Thats fine then the check should only cover new ones" The report lists this item for each Core or Lab source file whose diff adds a line that calls one of those four hooks by name and is not a `//` or `*` comment line; the reviewer finds an Effect called through an alias. Interaction logic lives in callbacks, and no Effect reacts to interaction state, so the report also finds these automatically: in Core and Lab source, an
  added Effect in a component (a component file, a hook file's helper
  component, or code outside every hook) and an added hook Effect without its
  reason comment, as the `no-new-effects` CI check
  (`.github/scripts/no-new-effects.mjs`) judges them; elsewhere, an added
  Effect with no comment that names the system it syncs; an Effect that only copies props
  or state into other state; an Effect that only copies a value into a ref
  (keep a latest prop or callback with `useCommittedRef` or
  `useCommittedRefInto` from `packages/core/src/hooks/useCommittedRef.ts`); a
  read of such a ref's `current` during render or in `useMemo`; a `ref.current`
  write during render, except lazy initialization such as
  `if (ref.current == null) ref.current = value`; and a DOM node in React state
  ([`architecture:react-component-runtime`](../architecture/react-component-runtime.md#boundaries-and-invariants)
  INV1, INV2, INV3 and INV17).
  The check reads only the lines a change adds or changes. Two render-time
  writes are not findings: Markdown's streaming fade-in refs, an exception that
  `component:Markdown` DEC-7 allows, and `useTableSortable`'s config ref, exempt
  as INV17's named gap until the owner decides.
- **k. Release notes and records (automatic).** A package that ships a change
  with no Changeset, a `[fix]`, `[feat]`, or `[perf]` Changeset for a package
  where nothing that ships changes, such as a change to tests or tooling only,
  and a gap row left in a record for a claim this change builds are findings.
- **l. Mergeable (automatic).** A conflict with the base branch is a finding.
  For the working tree, the check merges the last commit. It writes nothing to
  the repository.

### Use a fresh session for an agent's change

The author of a change reads intent into it. A reviewer reads only the diff.
When an agent wrote the change:

1. Start a new agent session that has no memory of writing the change. Check
   out the pull request branch.
2. Run `pnpm review:pre`.
3. Read every record and claim that the report lists.
4. Apply the protocol above and each listed checklist item to the diff.
5. Fix each finding, or split it out. Run `pnpm review:pre` again.
6. Request review when no finding is left.

## Public repository boundary

Descriptions, screenshots, commits, tests, and specification records are public. Do not include internal links, identifiers, hostnames, tools, or operational context.
