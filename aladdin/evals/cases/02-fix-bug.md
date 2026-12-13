---
id: 02-fix-bug
title: Fix an existing bug
risk: low
skills: repo-understanding, debugging, testing
---

## Objective

Fix a bug where an organization settings save drops a field because the code updates an entry only when it already exists in memory.

## Existing behavior

`frontend/AGENTS.md` forbids `if (store[id]) { store[id] = ... }` without an initialization branch. A missing entry is discarded.

## Expected behavior

When the stored entry is missing, the save initializes it from the current record and then applies the update. The value survives a reload from the same store the write used.

## Acceptance criteria

- The failing case is reproduced by a test before the fix.
- The fix uses the existing store helper.
- The test passes after the fix, and the previous assertions still pass.

## Likely files

- The settings or store module the failing test names.
- The test that reproduces the drop.

## Security

Do not widen access to bank or UPI fields while fixing the drop.

## Testing strategy

Run the single reproducing test, then the `default` profile.
