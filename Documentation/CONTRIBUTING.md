# Contributing

## Flow

1. Open an issue that says what is missing and when it is done.
2. Branch from `main`: `feature/`, `fix/`, `refactor/`, `docs/` or `test/`.
3. Commit one logical change at a time, in the form `feat(motion): …`, `fix(net): …`, `test: …`.
4. Open a pull request with summary, changes, tests and `Closes #N`. Say what was not tested.
5. Review it, fix each finding in its own commit, and merge with a merge commit when CI is green.

## Code

- One class per file, at most 300 lines, XML documentation on public members.
- C# 9. Namespaces follow folders.
- Rules go into the engine-free assemblies with tests. Unity code stays thin.
- Changing a number, the generator or the order of steps in Coin Sprint needs a new ruleset version.
- `.meta` files are created by the editor, never by hand ([D4](DECISIONS.md)).

## Never commit

Secrets or `.env` files, recordings of people, poses of real people, assets without a verified licence.

## Tests

[TESTING_REPORT.md](TESTING_REPORT.md) lists the commands.
