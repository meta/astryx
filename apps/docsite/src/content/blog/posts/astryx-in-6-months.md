---
slug: astryx-in-6-months
title: 'Astryx in 6 Months'
description: 'Astryx turns six months old: 37K GitHub stars, 14.6M npm downloads, 860K website visitors, and the community that made it their own.'
dek: 'Six months since we open-sourced Astryx — what you built, what you taught us, and where we go in 2027.'
date: '2026-12-24'
type: 'story'
authors: [team]
tags: [astryx, design-system, open-source, community]
coverImage: '/blog/astryx-in-6-months/cover.png'
coverAlt: 'Astryx 6 months header artwork with product screenshots around the words 6 months'
relatedDocs:
  - title: 'Introducing Astryx'
    href: '/blog/introducing-astryx'
  - title: 'One Month of Astryx'
    href: '/blog/one-month-of-astryx'
---

Astryx turns six months old today. 🎂

On June 24, we open-sourced the design system Meta had used internally for eight years. Many of you have been building with it since the first week — theming it, filing issues, sending pull requests, and telling us exactly where it falls short. This half-birthday post is a look back at what you made of it, and a thank-you.

The most encouraging part of these six months hasn't simply been adoption. It's been watching you make Astryx your own, contribute back, and show us what a shared foundation needs to become.

![GitHub metrics: 37,241 stars, 2,813 forks, 183 contributors, 10,032 commits, 68 published releases](/blog/astryx-in-6-months/astryx-six-months-github.png)

As of today, the [Astryx repository](https://github.com/meta/astryx) has reached **37,241 stars**, making it the **second most-starred repository in the github.com/meta organization**. It also spent **four days at #1 on GitHub Trending**, and hit **#1 on GitHub Trending the week of Nov 9** ([@trending_repos](https://x.com/trending_repos/status/2122300773203923448)). The repository has **2,813 forks, 183 contributors, 10,032 commits, and 68 published releases**.

![Website metrics: 860K visitors to astryx.atmeta.com](/blog/astryx-in-6-months/astryx-six-months-website.png)

This website has had **860K visitors** in six months — reading the [documentation](https://astryx.atmeta.com/docs/getting-started), trying components in the [interactive playground](https://astryx.atmeta.com/playground), and, if our referrer stats are anything to go by, arriving in large numbers from search and social posts by people recommending Astryx to each other. A design system is only useful when teams can understand it, adapt it, and trust it in real products, so that traffic means a lot to us.

![npm metrics: 14.6M downloads, 9.5M+ for @astryxdesign/core and 5.1M+ for @astryxdesign/cli](/blog/astryx-in-6-months/astryx-six-months-npm.png)

From June 24 through December 23, 2026, Astryx packages were downloaded **14.6 million times** from npm: **9.5M+ downloads of @astryxdesign/core** and **5.1M+ downloads of @astryxdesign/cli**. Those downloads are your projects and workflows, and they've kept climbing every month since launch.

## You made it yours

You already know the pitch: accessible React components, [StyleX](https://stylexjs.com/blog/introducing-stylex), design tokens, and theming, so a product can start from a consistent foundation and still feel like its own. What we didn't know in June was how far you'd take that. New brands, new themes, forms and list views built with the CLI and templates, interfaces generated with coding agents against the same components you ship by hand.

That last part has become a theme of the year: a design system is also an agent skill. When your agent can find the right component, inspect its API, and build with the version installed in your project, the generated UI inherits the same styling and interaction patterns as the rest of your app — and you review and extend it against the same system.

## Community feedback became shared improvements

One example started with a developer building an Arabic- and Kurdish-language application. [The request](https://github.com/meta/astryx/issues/3618) showed how hardcoded English strings could block localization, and it helped trigger a broader [internationalization effort](https://astryx.atmeta.com/blog/internationalizing-astryx): message catalogs, locale-aware text, and checks of rendered right-to-left layouts. Community review then improved translations and showed us where our guidance needed to account for different languages and reading directions. Localization became a system capability, not cleanup left to individual products.

![Community metrics: 202 external contributors, 1,303 pull requests opened, 876 merged](/blog/astryx-in-6-months/astryx-six-months-community.png)

By the numbers, through December 24, 2026, **202 external contributors** opened **1,303 community-labeled pull requests**, with **876 merged**. Every one of those brought a perspective we didn't have inside Meta.

## More ways to build, and more to learn

Along the way, we [announced RichText as a stable Astryx package](https://astryx.atmeta.com/blog/introducing-astryx-richtext), and [Astryx became available in v0](https://astryx.atmeta.com/blog/astryx-is-now-available-in-v0), giving you another way to start from Astryx components when generating interfaces.

Your feedback also shaped the day-to-day tooling. The [CLI](https://astryx.atmeta.com/blog/the-astryx-cli), [templates](https://astryx.atmeta.com/blog/astryx-cli-build-command), and documentation help you and your coding agents find the right components and build with the version installed in a project. Our [vibe-test](https://astryx.atmeta.com/blog/vibe-tests) work explores how generated interfaces can be evaluated against the same design system, so you can iterate with clearer feedback. And in [Automating reviews](https://astryx.atmeta.com/blog/automating-reviews), we shared how specs — not code — became our source of truth for trusting agent-written pull requests.

We also made Astryx work better across more of the stack. [v0.6.0](https://github.com/meta/astryx/releases/tag/v0.6.0) added responsive theme rules and new component capabilities. [v0.7.0](https://github.com/meta/astryx/releases/tag/v0.7.0) focused on making components more robust in real applications, and by [v0.7.16](https://github.com/meta/astryx/releases/tag/v0.7.16) the work had shifted toward hardening real workflows: validation timing in forms, mobile state and focus, rich-text and table behavior, links, and more efficient tooling. Components follow [WAI-ARIA keyboard patterns](https://www.w3.org/WAI/ARIA/apg/patterns/), and release checks help catch accessibility issues earlier.

We also got to meet some of you in person in San Francisco, [talking with the design-systems community](https://www.meetup.com/design-systems-community/events/315874598/) about how AI agents are changing the way interfaces are built. We kept coming back to the same question: how do we preserve design intent as generation gets faster? Clear guidance helps agents work with the right components and patterns, and checking the generated interface shows how it looks and behaves in practice.

## Looking toward 2027

In the next six months, we want to see more of you make Astryx your own with new brands, more language contributions, and new patterns for interfaces built with agents. We'll keep learning from your real workflows and making useful guidance and examples easier to find.

If you're new here — welcome, and happy half-birthday to us — [start with the docs](https://astryx.atmeta.com/docs/getting-started) or [try the playground](https://astryx.atmeta.com/playground), build a small form or list view in your React 19+ project, and [share what you learn](https://github.com/meta/astryx/discussions). If you've been here since June: thank you. Your questions, contributions, and experiments are what turned a shared foundation into a community.

Here's to the next six months. 🎉
