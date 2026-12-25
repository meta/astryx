<!-- Use this template only when appearance is the primary intent. -->

## User impact

<!-- Who is affected, in what visual state, and what becomes clearer, more consistent, or more usable? -->

## Visual authority

Choose one and link it:

- [ ] Existing component/module `DD` row reused or amended.
- [ ] Durable component-local intent added to the optional `Design decisions` table by a team design owner.
- [ ] Correction already settled by current family, design, theme, or objective accessibility authority.
- [ ] New shared or cross-component direction settled in `docs/design/`.

<!-- External contributors are not expected to author or update specifications. Maintainers record missing authority. A human request supplies intent; current authority still requires owner approval of its content. -->

## Before and after

<!-- Embed matched real-browser screenshots. Keep viewport, content, theme, and state identical except for the change. -->

## State matrix

<!-- Cover relevant themes, light/dark modes, viewport/container sizes, LTR/RTL, input states, and the unchanged legacy/default path. -->

## Scope

Components: <!-- the components and modules this PR changes, comma-separated -->

<!-- Claim only what this change does, and check each claim you make against the case that would make it false. Do not list every path that keeps its earlier behavior: each path you list is one more claim that reviewers must verify. Where this template asks for a representative unchanged path, show one, and link a follow-up issue for the others. -->

- [ ] Appearance is the primary intent.
- [ ] Behavior, API, interaction model, and unrelated layout changes were removed or split.
- [ ] The evidence shows the changed pixels actively running, not only source or computed styles.
- [ ] Public text and artifacts contain no internal Meta context.

## Testing

<!-- Visual regression, focused tests, and browser checks. -->
