---
name: frontend-engineering
description: Implements a visible behavior in the existing page, component, and client data flow. Use when a phase changes what a person sees or submits. Do not use it to redesign the visual system or to add a new client data library.
---

# Frontend engineering

## Required context

- The user story for this phase.
- The page or component the plan names.
- The existing client pattern that page uses to load and submit data.

## Procedure

1. Open the page the plan names and follow one submit or load path to the request it already makes. Completion: you can name that request and the fields it sends.
2. Change the smallest component that renders the new behavior. Completion: the story's action is possible on that page.
3. Send the fields the existing API already accepts. Completion: the payload matches a handler you have read, including fields a person expects to be saved.
4. Keep read-only data read-only. Completion: a control the server will reject is not presented as a successful save.
5. Run the phase profile. For a visible change, also run the `ui` profile when `verification.json` defines one. Completion: both commands have been run, or the scratchpad says the ui profile is absent.

## Implementation guidelines

Use the layout, form, and fetch style already on that page. A new dependency is a medium-risk plan change, not a silent install.

## Failure modes

- A second data client beside the one the page uses.
- Hiding an error state so the screen looks finished.
- Editing a shared component's unrelated callers.

## Verification

The phase profile has run. A visible change has the ui profile result when that profile exists.

## Done

The story can be performed on the page, the request matches the handler, and the checks have been run.
