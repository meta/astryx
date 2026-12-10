---
title: 'Automating reviews: how Astryx learned to trust agent PRs'
description: 'Two failed AI reviewers, one that worked, and why specs, not code, are now our source of truth.'
date: '2026-12-09'
type: 'engineering'
authors:
  - 'cixzhang'
tags:
  - 'AI'
  - 'Specs'
  - 'Code review'
---

It became clear that building within [Astryx](https://github.com/meta/astryx) can be much faster with agents, but review was our next bottleneck. On Astryx today, about 111 new PRs arrive every 2 days, about 40 of them from outside contributors, and each one takes a median of 3 review rounds before it’s approved. The slowest 10% take 9. Before agents, people rebuilt slowly, so rereviews came back slowly too. Now every round comes back almost immediately. For human reviewers, it was completely untenable.

Some open source projects have closed the door to agent contributions. This is unfortunate; at Astryx we think our community is one of our best assets, so we set out to make agentic code review work for us. Here’s our journey so far, and what we learned on the way.

## Why review is the new bottleneck

![Code flows through four stages: ideate, build, review and land. Agents sped up ideate and build. Review is about trust.](/blog/automating-reviews/review-flow.png)

Code flows through four stages: ideate, build, review and land. Agents make the first two much faster, and in a well-structured system they do both well. Review didn’t move, because review is about trust and context. How well do you trust code coming from people’s agents, which don’t know your codebase as well as you do or have full context on the different use cases you need to support? Since review sits right before code enters the codebase, the reviewer also takes on the responsibility for what lands, so it can sometimes feel like the reviewer takes on double the work and responsibility.

![Review is a loop: build, review, then changes requested send the PR back to build. Approved PRs land.](/blog/automating-reviews/review-loop.png)

Review is also a loop, not a step. A PR that gets changes requested goes back to build. So the next round of review is every PR that didn’t make it through last time, plus all the new code. The queue compounds, and every pass lands on the reviewer.

## Failed reviewer 1: learning from watching me

![Attempt 1: I review PRs with my agent, it records my decisions as rules, a reviewer bot applies them, and a critic checks each review.](/blog/automating-reviews/attempt-1-watching-me.png)

In the first version, I spent a weekend in July reviewing PRs with my agent and having it record all my feedback and decisions: 100 reviews across 89 PRs. [The rules from that work](https://github.com/cixzhang/astryx/wiki/Critic-Rules), once written down, passed 100 within a week (142 at their peak). Then we set a reviewer to work with those rules, plus a critic loop that rejected reviews that didn’t meet content standards.

The results were mixed. The agent approved PRs I would have stopped, and requested changes too aggressively on PRs that only needed a rebase and a CI update. With long contexts, the model drifted into its own language and the output was hard to read. As we added more human reviews and more trials, the rule list grew until it contradicted itself. Watching a human didn’t give the agent judgement.

## Failed reviewer 2: a checklist

![Attempt 2: write principles and a checklist, check 10 weighted areas, grade each component A to F, and run nightly audits.](/blog/automating-reviews/attempt-2-checklist.png)

Next I set up rules and principles: [a checklist](https://github.com/meta/astryx/wiki/Component-Audit-Rubric) across internationalization, accessibility, API patterns, code quality and design patterns. It was great for components. We now run nightly component audits with it: 159 components graded, 41 improved after their first audit, and 118 nightly audit PRs merged since September.

But it didn’t scale for review. Layers have complex interactions and accessibility requirements, tables have a whole plugin system, and almost every component had its own detail. New patterns weren’t on the list. Worst of all, the reviewer casually accepted new props and APIs, expanding our surface without realizing it. A bug fix would add a new API, and the reviewer only commented on whether the code was correct, not whether it should be there at all.

A few weeks into the review madness, I’d spent multiple weekends doing hundreds of reviews with my agent and my trust still wasn’t growing. I tried outside approaches too. [Lauren Tan](https://github.com/cursor/plugins/tree/main/pstack) had a reviewer that used two different models to cross-check each other, which did a better job of catching defects. Matt Pocock has [skills about writing skills](https://github.com/mattpocock/skills) that I tried to use. It wasn’t until we used spec-driven development on another project that we thought to try it in Astryx.

## The mental model

![Agents struggle with loose guardrails and judgement calls about new APIs and features. They do well at finding and fixing defects and enforcing clear contracts.](/blog/automating-reviews/defects-vs-judgement.png)

Here’s the model that finally made sense to me. Agents are getting better at evaluating correctness and finding defects, but they’re still quite bad at judgement: whether to accept a new prop or API surface, how to design the system beyond the specific ask, and how to find the correctly scoped change. They tend to build and validate only inside the bubble they were given. And the human side is lossy too: different people work on different parts of the system and don’t always know the decisions that affect their work. So don’t ask the agent to make the judgement call. Make it once, write it down precisely, and let the agent enforce it.

![A loosely defined space lets agents drift past the edges. A precisely defined space, with APIs, contracts, behavior and design, lets agents stay inside.](/blog/automating-reviews/defined-space.png)

Think of your codebase as the space you define for agents to work in safely. The more precisely you define it, the better your agents can guard and enforce it for you.

## Spec-driven development

We started on Aug 30, 2026. The first specs were about how to write specs, plus templates. [Astryx specs](https://github.com/meta/astryx/tree/main/docs/specs) have large, structured front matter that links each spec to related specs and to evidence, and a lookup script lets agents pull the right information fast. Our contribution skills and references point agents to the spec system, so they write code to spec. Specs cover the full range: system-wide principles and architecture, component families, individual components and design.

![Every PR lands in one of three buckets: accept (30% of reviews), reject (55%) or needs human (14%).](/blog/automating-reviews/three-buckets.png)

It worked. The reviewer sorts PRs into three buckets: accept, because it meets the spec; reject, because it doesn’t; and needs human, because no spec covers it yet. In the week of Nov 30, across 2,402 AI reviews on the 407 PRs it approved at least once, 30% approved, 55% requested changes and 14% went to a person. That last bucket matters most: it’s how we keep human oversight on the system and keep our contracts clean.

## How it’s going

![Merged PRs per week rose from about 121 before AI review to about 454 now, while median time from open to merge dropped to 3.3 to 5.5 hours.](/blog/automating-reviews/merged-prs-per-week.png)

We now have 372 specs, 323 of them approved, and 181 of our 184 documented core components have a component spec. Merged PRs per week went from about 121 before AI review to about 454 now. Median time from open to merge went from 31–43 hours with AI review but no specs, to 3.3–5.5 hours today. That’s close to where we were before AI review, 1–8.5 hours when nearly every PR came from the core team, at almost four times the merged volume.

Specs also let us rebuild Astryx for iOS, using the specs plus web behavior and appearance as the guide. Our Swift native package has more than 100 merged PRs, 106 so far, built against just 17 specs. The review agent loops with the build agent until each PR meets them. The steward, the maintainer who owns that part of the system, only needs to set the constraints, the API contracts and the behavior.

## From my session to automated review

This started as me and my agent in one session. It grew into a shared review bot that checks every PR against the specs the moment it’s ready, and now the build and review agents loop until a PR meets the spec. [Ivor](https://github.com/imdreamrunner) set up the automated system for us and he'll have more to write about it in an upcoming blog post.

The team had to adjust too. Engineers used to get reviews from each other; now they’re free to land once they pass automated review. New specs still get a human review: trusted engineers can self-approve specs for their own projects, and a steward reviews every other spec update. We found that human review can actually trip up the loop. The bot picks up changes immediately, but a human review lingers until the reviewer remembers to clear it. So we refine specs, request reviews through the automated system, and fix forward.

## The new bottleneck, and what we learned

Of course, specs are now the bottleneck. Defect fixes pass review easily, but any new feature or component triggers “needs human” and a steward has to write a spec for it. That still needs a human touch, and I don’t think I’d ever be comfortable having an agent make those decisions -- then again who knows. Crazy things have happened this year that have challenged my beliefs of what I can trust agents to do. A year ago, I didn’t think I’d ever allow agent reviews at all.

![Four tips: write specs for agents, govern with modules, keep a needs-human path, and record behavior and intent.](/blog/automating-reviews/tips.png)

- **Write specs for agents.** Specs are hard for people to read, so I ask an agent to generate an explainer with a few sections for me to review. I don’t ask it to make the spec more human-readable: when we back-tested, that made review worse. Specs are for agents; explainers are for humans.
- **Govern with modules.** Give each shared system, like how overlays stack or where focus goes, its own module spec, and have every component spec point to it. The system then gets built once instead of repeated in every component.
- **Keep a “needs human” path.** Anything new goes to a person, who decides and writes the spec. That’s where judgement belongs.
- **Record behavior and intent.** Don’t over-index on specs. Say what the system does and why. A decision log grows and contradicts itself, and implementation details lock in one way of building something when any implementation that meets the behavior should pass.

## Expectations and reality

When we started Astryx, we thought code was the source of truth, because it was what engineering and design worked on together and what it produced was how the component behaved. We also thought reviews couldn’t be automated and always needed a human touch. Soon after launch it was clear that if we wanted to engage with our community and scale for ourselves and our partners, code review was the bottleneck, and we needed a system that could safely accept changes at scale.

Now specifications are our source of truth, and that’s a system we can track and build on to gradually shrink even the spec bottleneck. We accept and merge far more code, and we can support partners who are just as agentically driven.
