# Review gate

How pull requests are gated for review in this repo. The goal: **let the team
move fast in their own domain, require review where risk or unfamiliarity
warrants it, and keep the PR queue readable** (a PR awaiting review shows a
neutral yellow "waiting" signal, not a red failure).

## TL;DR

| Author                            | High-risk code                                  | Design-affecting change                    | Everything else           |
| --------------------------------- | ----------------------------------------------- | ------------------------------------------ | ------------------------- |
| **Eng owner** (`ENGOWNERS`)       | self-serve                                      | advisory label only                        | self-serve                |
| **Design owner** (`DESIGNOWNERS`) | needs code review                               | the review app's approval                  | the review app's approval |
| **Contributor** (anyone else)     | needs code review                               | needs code review + design label           | needs code review         |
| **Bot** (Dependabot, etc.)        | exempt (in React Native lab: needs code review) | exempt (in React Native lab: design label) | exempt                    |
| **The review app** (`REVIEW_APP`) | trainer pass                                    | trainer pass                               | trainer pass              |

- **A design owner's pull request** clears with the review app's approval of
  its exact head, or with no review when every changed path is in a safe space
  (`packages/lab/`, `apps/sandbox/`, `apps/storybook/`). Their code in a package other than Core, Lab and the themes, in any language (docs, text files, images, fonts, license and changelog files and templates excepted), and an added, removed or renamed token, need an engineering owner (`spec:AST-030` DEC-36). The gate reads any change to a file that defines tokens (Core's token files and the syntax token vocabulary) as one, so a change to a token's value waits for an engineering owner too (an FR15 gap).
- **The review app's own pull requests** need a trainer pass: an engineering
  owner's approval of the exact head. The app cannot approve its own work.
- **Code review is the only hard gate.** It shows up as the `review-required`
  status: `pending` (🟡, blocks the merge), `failure` (🔴, a request for
  changes at the head blocks the merge), or `success` (🟢).
- **Design review is advisory** — it labels the PR and requests design owners,
  but does not block the merge.
- An entitled owner's **approval clears the gate automatically** (no manual step).
- **On a fork pull request, also post the owner command.** GitHub can hold a
  fork's review event until a maintainer approves the run (a first-time
  contributor, for example), so the approval alone may not reach the gate. An
  engineering owner who approves a fork pull request also posts
  `/approve-spec <full-sha>`: the command re-evaluates both halves of
  `review-required` from the current head, the code review included.
  Only the review-clear reconcile waits on the held review run (it runs when
  that run completes), and the owner command and a dispatch repeat it, so the
  held run never needs approving. GitHub's approve endpoint refuses such a run
  anyway ("This run is not from a fork pull request or queued by the Actions
  bot"). If the command was not posted, an engineering owner can run the
  "Review signal" workflow by hand with that pull request's number, which reads
  the reviews and re-evaluates both halves the same way.
- **Write-access authors can also clear it with the review app.** When the PR
  author has write or admin permission on the repository (internal
  contributors, including designers and partners who are not owners), the
  latest approval from the review app named in the `REVIEW_APP` repository
  variable on the exact current head clears the gate outside React Native lab and a design owner's engineer-only change (DEC-36), where only an engineering owner's approval clears it. A later request for
  changes from the app, or an engineering owner's request for changes on that
  head, fails it; a dismissal or a new commit makes it pending again. Authors without write
  access, including fork contributors, still need an engineering owner's
  approval. If `REVIEW_APP` is unset or the permission cannot be read, the app's
  reviews have no effect.

## Spec records

Any PR that creates, changes, or archives a `current` architecture, component,
family, design, or system spec needs a spec owner's approval of its content
(`architecture:knowledge-contracts` DEC-14), which `review-required` carries
after code review: `pending`, never red, with `⏳ Waiting for human spec
approval: …` naming who can approve. ENGOWNERS approve every record kind; design
and theme records also accept DESIGNOWNERS. Approve with `/approve-spec
<full-sha>` at the start of a comment (the trigger matches the raw body) or a
non-author review. An ENGOWNER author may approve their own pull request with
the command at its exact head, and that approval is complete for the decisions
they make in it (`architecture:knowledge-contracts` DEC-27). A change to another
account's Decider or `approved_by` line still needs that account's approval
(INV31), and another owner's request for changes holds the gate until that owner
approves again. `/revoke-spec` withdraws. The gate's details give the command to
copy and why an approval no longer counts; it posts no comments.
`spec-owner-approval` records the spec decision the other writers read.

The gate never re-decides a merged or closed head. A run that starts after the
merge publishes nothing, and neither does a run yielding to a newer one.
GitHub has no conditional status write, so the window between the last read and
the write cannot be closed; the gate makes it one API call wide by reading the
live pull request last, and if a status still lands on a head that settled
during that window, the run logs the status as unverified.

The gate decides approval only; it never enables auto-merge.

A PR changes only spec records when every changed path is one of:

- `docs/specs/<id>/spec.md` or `plan.md`;
- a family or design spec (excluding indexes, templates, schemas, and assets);
- a component or module record under `docs/specs/components/`.

Draft-only spec records can merge after validation without owner approval.
Approval reads the record against the `## Writing rubric results` the author
reports in the pull request description (`docs/contributing/spec-writing.md`);
a record pull request without them is incomplete. That is a review convention,
not a status this gate publishes.
Pure spec-record PRs do not add Changesets because they do not release packages;
CI rejects a PR containing only spec records and `.changeset` entries.
That classification fails closed on an empty or truncated file list and checks
both sides of a rename. Pure spec-record PRs run knowledge validation, skip
runtime/build/visual work with successful required-status acknowledgements.
Mixed code/spec changes keep full CI.

## Sources of truth

| File                             | Meaning                                                                                                                                                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/ENGOWNERS`              | Engineering team. Self-serve **code** and approve every spec kind.                                                                                                                                               |
| `.github/DESIGNOWNERS`           | Design team. Self-serve **design** and approve visual specs. Checked first.                                                                                                                                      |
| `.github/CODEOWNERS` (`*` line)  | Who can **clear** the code gate (and native review requirement).                                                                                                                                                 |
| `REVIEW_APP` repository variable | The review app (exact `name[bot]` login) whose exact-head approval clears the code gate for write-access authors outside React Native lab and a design owner's engineer-only change (DEC-36). Unset disables it. |

Author bucket is resolved in order: **design owner → eng owner → contributor.**
A handle in both files self-serves code as an eng owner and gets no design label. Anyone in neither file is a contributor (and gets a quiet `community`
label so the contribution queue is filterable).

## What counts as high-risk / design-affecting

Detection is **deterministic** (no LLM in the enforcement path): code detection
is path-based; design detection combines paths with a deterministic score over
the diff content (`.github/scripts/lib/classify-visual.js`), because most
component styling is an inline `stylex.create` edit in a `.tsx` that no path
pattern can see. `packages/lab/**` is filtered out entirely first — lab is
canary staging, so new components there are expected and never gate.

**High-risk code** (drives the code gate):

- a new package (`packages/<name>/package.json` added)
- a new component/module in a published `src/` (not lab)
- a runtime change under `packages/core/src/**` (incl. styling `.tsx`) — core
  has high blast radius. Files that no product code imports are not a runtime
  change: a file name that contains `.test.` or `.test-`; a file name whose
  last part before its `.ts` or `.tsx` extension is `-testing`, `.testing`,
  `.spec`, `.fixture`, `.bench`, `.stories`, `.example` or `.examples`; and
  files under `__tests__/`, `__fixtures__/`, `__mocks__/`, `__snapshots__/`,
  `example/` or `examples/`. Other names, such as `Foo.spec.d.ts` or
  `Item.fixture.data.ts`, still count
- a public API surface change (a `src/**/index.ts(x)` barrel or a
  `package.json`)
- any change in React Native lab (below), a bot's included
- **plus:** _any_ PR from a contributor (see policy note below)
- **plus:** a design owner's change outside the safe spaces (the review app's exact-head approval clears it, except their code in a package other than Core, Lab and the themes and any change to a token file, which need an engineering owner)

**Design-affecting** (drives the advisory design label):

- StyleX styling, theme/token files, template `.tsx`, docsite visual dirs
  (`app`/`components`/`themes`)

**Safe spaces** (never gate): `sandbox`, `storybook`, `lab`.
**Design spaces** (advisory, not blocking): `themes`, `templates`, `docsite`.
**React Native lab** (`packages/react-native/`, `packages/react-native-expo/`;
canary-only, like `lab`, in lab status under `spec:AST-112` FR14): engineering owners self-serve, and a lab-only pull
request of theirs needs no owner decision (`architecture:knowledge-contracts`
DEC-25). Every other author's change there is high-risk, and only an
engineering owner's approval clears it; the review app's approval does not.

## Policy note — contributors

All contributor (non-owner) PRs require code review, not just high-risk ones.
External contributors can't self-merge anyway; this mainly ensures a human on
internal contributors' PRs. Engineering owners still self-serve code; a design owner's change outside the safe spaces waits for the review app's approval.

## The mechanism (two workflows)

```
① PR opened / updated  ──pull_request_target──►  review-signal.yml : flag
     the review app (REVIEW_APP)? → pending until an eng owner approves the exact head
       (the trainer pass), failure on an eng owner's request for changes at it,
       then "Cleared by code-owner approval.", stop
     other bot, outside React Native lab? → status success, exempt, stop
     resolve author bucket (DESIGNOWNERS → ENGOWNERS → contributor)
     detect high-risk / design from changed paths (lab filtered out)
       (over GitHub's 3,000-file list limit, the paths come from a diff of
        fetched git objects; nothing is checked out)
     read reviews → codeApproved / designApproved
       (code: ENGOWNER approval, or REVIEW_APP's latest exact-head
        verdict approving when the author has write/admin permission,
        outside React Native lab and a design owner's engineer-only change)
     effective gate = detected/contributor/design-owner gate AND NOT eng owner AND NOT approved
       → labels: needs:code-review · needs:design-review (advisory) · community
       → request reviewers: CODEOWNERS (code) · DESIGNOWNERS (design)
       → if code-gated: disable auto-merge
       → set commit status "review-required": pending 🟡 (blocks) | failure 🔴 (changes requested at the head) | success 🟢
       → neutralize any stale action_required "review-required" check run

② approval  ──pull_request_review──►  review-signal runs a tiny "anchor" job
     so the workflow COMPLETES, which fires:
   ┌─────────────────────────────────────────────┐
   │ review-clear.yml  (workflow_run, base token) │  ← works for fork PRs
   └─────────────────────────────────────────────┘
     resolve the PR by the run's head_branch (head_sha points at main here)
     entitled CODEOWNER approved, or REVIEW_APP approved a write-access author
     whose PR stays outside React Native lab and is not a design owner's engineer-only change (file list read in full)?
       → drop needs:code-review · status → success 🟢 · neutralize stale check
     effective changes requested (owner, or the app for a write-access
     author)?
       → status → failure 🔴 · restore needs:code-review
     dismissed, or an app-cleared gate no longer qualifies?
       → status → pending 🟡 · restore needs:code-review

③ branch protection on main
     required status context "review-required": pending or failure blocks, success allows
     ⇒ blocks non-admin merges until the status is success
```

## Enforcement

`review-required` is a **required status check** on `main`; no native
approving-review count is required, so the status alone is the review gate.
Because a required check blocks non-admin merges regardless of write access, a write-access author who is not an engineering owner still needs an engineering owner's approval or, outside React Native lab and a design owner's engineer-only change, the review app's exact-head approval.
(Repo admins can still bypass.)

### The spec decision status

`spec-owner-approval` is the spec-owner job's decision: the other writers of
`review-required` read the spec half from it. It is not a required check;
`review-required` blocks on a missing spec approval. To re-publish a head's
statuses, run `gh workflow run review-signal.yml -f pr=<number>`.

## Why a commit status (not a check run)

The gate is a **commit status**, not a check run, for two reasons:

1. Branch protection requires `review-required` as a **status context**
   ("Expected — waiting for status to be reported"); a check run of the same
   name does not satisfy it.
2. A `pending` status renders as a neutral **yellow** dot ("waiting"), not a red
   failure — so a PR awaiting review does not add red noise to the queue.

PRs gated before this switch may carry a stale `action_required` **check run**;
both workflows neutralize it (a leftover would otherwise drag the status rollup
to failure).

## Recovery / manual re-flag

`review-signal.yml` has a `workflow_dispatch`:

- blank `pr` input → re-flag every open, **non-draft** PR (backfill / mass
  recovery). A draft is re-flagged when it becomes ready for review.
- blank `pr` plus `batch` `k/n` → re-flag only the open, non-draft PRs whose
  number mod n is k−1. One job has 15 minutes, about 100 PRs, so split a large
  backfill: `gh workflow run review-signal.yml -f batch=1/4`, then `2/4`, `3/4`
  and `4/4`. A backfill also stops, failing with where it stopped, before the
  job token's hourly API budget runs low; re-run after the reset it names.
- a PR number → re-flag just that one

Use it if a PR's `review-required` ever gets stuck (e.g. the workflow was added
after the PR was opened, or a stale check run lingers).
