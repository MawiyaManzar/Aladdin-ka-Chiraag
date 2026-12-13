---
name: documentation
description: Updates the feature catalog and the docs that describe behavior a change actually shipped. Use when a story's behavior changes or a reader would be misled by the current doc. Do not use it to invent features or to rewrite unrelated docs.
---

# Documentation

## Required context

- The accepted spec, or the code you just read.
- `docs/FEATURE_CATALOG.md` when it exists.
- The doc page that already describes this feature.

## Procedure

1. Read the catalog entry for the feature. Completion: you can say whether the entry matches the code.
2. Update the entry from the code or the accepted spec. Completion: the entry names who uses it, how it behaves, the key files, and an invariant that must stay true.
3. If the code and an older doc disagree, write both facts in the entry and name the files. Completion: the disagreement is visible and neither side was deleted to make the paragraph smooth.
4. Leave docs you did not read unchanged. Completion: the diff's documentation files are ones this task changed.
5. Do not paste secrets, local paths that contain credentials, or sample tokens from a failure log.

## Implementation guidelines

The catalog is the source of truth for what the software does. A README command list should match `pnpm aladdin --help`.

## Failure modes

- Documenting a route you did not open.
- Resolving a product contradiction by picking the version that was easier to implement.
- Adding a new top-level doc for a note that belongs in the catalog.

## Verification

The catalog entry's key files exist in the tree you reviewed.

## Done

A reader can tell what the feature does, which files own it, and which older statement is in conflict if one remains.
