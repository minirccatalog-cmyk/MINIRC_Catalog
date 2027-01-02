# MINI RC — Mandatory project working rules

Applies to the entire repository (human developers and AI agents). The owner is PHANToM. Read this file and [docs/README.md](docs/README.md) before any change.

## Non-negotiable: code and documentation move together

1. Before editing, inspect the current working tree, applicable instructions, implementation and all current Markdown documentation in the repository. Do not assume an earlier chat or document is current.
2. For **any** code change, including frontend, Admin, backend, Apps Script, schema, migrations, scripts, config, assets, dependency versions and tests, review **every** active document for consistency. Update every affected section in every affected file in the same change. No exception for small fixes, refactors, feature removal, rollback, visual changes, or temporary work that is shipped.
3. Check the README, document index, architecture, data/Sheet schema, snapshot, synchronization, deployment, feature/user guides, performance and testing documentation against actual changed behavior. Correct stale paths, names, examples, screenshots, limits, commands, and diagrams. If a document is unaffected, record that fact in the change summary; do not manufacture meaningless edits.
4. Sources of truth: current implementation and reproducible tests. Distinguish code behavior, verified local test, measured result, production confirmation, target, and historical note. Never claim a feature or deployment was verified without evidence. Mark unknowns and historical plans explicitly.
5. Update relevant tests when UI, API contracts, data shape or behavior changes; do not weaken assertions just to make them green. Run the appropriate local checks and `npm run build`; report failures and untested areas honestly. Do not run tests that mutate live shop data without explicit owner approval.
6. Keep files organized under the existing directories. Add new docs in the appropriate subfolder and update the index and links. Do not move runtime entry points, assets, migration files, local configuration or user work without checking references and obtaining approval where needed. Do not delete or overwrite unrelated changes.
7. Never commit actual local credentials, private configuration values, personal records, or test artifacts. Use generic placeholders in examples. Keep legacy/historical material identified and separate from active instructions.
8. A change is not complete until docs match code, links resolve, tests/build results are recorded, and the final summary identifies updated documents, verification status and any unresolved discrepancies. Commit code and documentation together when requested; push/deploy only within the requested scope.
9. If a required validation cannot run, explain why and leave the work marked incomplete rather than inventing a result.

## Definition of done

- [ ] Current code and all active documentation reviewed.
- [ ] Every affected document updated, index and references checked.
- [ ] Feature behavior and data contracts agree with the code.
- [ ] Relevant tests and build run (or documented blocker).
- [ ] No unrelated files, user experiments or live data modified.
- [ ] Final summary lists documentation changes, tests, and remaining work.
