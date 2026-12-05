---
'@astryxdesign/core': patch
---

[experimental] `setInteractionTracer_experimental`: a sample for discussion, not for release. It sets the tracer that Core components call, so an app's tracing library can measure when opened content is usable. A modal Dialog with no interaction in scope starts a `dialog.open` interaction when it opens, unless it is inside a closed or untraced modal Dialog, and a Spinner with an interaction in scope renders the tracer's loading attributes. Types: `InteractionTracer_experimental`, `TracedInteraction_experimental` and `InteractionScopeHostProps_experimental`. Without a tracer, Core starts nothing and renders nothing more.

@imdreamrunner
