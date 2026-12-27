# @astryxdesign/react-native guidance

This file is the package's instruction surface for people, agents and review. The repository's root guidance still
applies.

## Props take the web's names

Before adding or naming a prop, read the web core component's props and use the web's name and shape, including
standard attributes the web passes through (aria-*, role). An RN-only name needs a platform reason checked against the
current React Native release, and that reason goes in the component's additions file. Review flags a new prop whose web
counterpart exists under another name.
