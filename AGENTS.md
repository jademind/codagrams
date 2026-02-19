# Codagrams Agent Guide

## Project Idea
Codagrams is a VSCode extension that detects Mermaid code blocks in text-based files, renders diagrams in the background, and displays them inline below the respective block.

Core goals:
- stable inline visualization of Mermaid in VSCode
- performant, asynchronous rendering with debounce and cancellation
- deterministic caching to avoid unnecessary render runs
- modular, maintainable architecture according to the PRD

## Sources of Truth
- Requirements: `prd.md`
- Implementation order and tasks: `plan.md`

## Development Principle
- Work strictly along `plan.md` in logical order.
- Only implement tasks whose status is `OPEN`.
- Every change must be validated with build and tests after implementation.
- After successful validation, set the processed task in `plan.md` to `DONE`.

## Standard Workflow per Task
1. Take the first task in `plan.md` whose status is `OPEN`.
2. Analyze the task and read `AGENTS.md` and `MEMORY.md`.
3. Implement the task in the smallest meaningful changes.
4. Validate with build and tests.
5. If successful: set the corresponding line in `plan.md` to `DONE`.
6. Document relevant findings, decisions, and open points according to the "MEMORY SYSTEM".
7. Create a structured, detailed commit.

## Test Automation per Development Step

Each development step is only complete when automated validation is successful.

### Required Test Commands

The project scripts must provide at least these commands and keep them stably executable:
- `npm run build` for TypeScript build and static compile validation
- `npm run test:unit` for unit tests of individual services/modules
- `npm run test:extension` for automated VSCode extension tests (integration via VSCode Test Runner)
- `npm run verify` as full check (`build` + `test:unit` + `test:extension`)

### Release/Packaging Command

- `npm run package` creates a local VSIX without link rewrite (`--no-rewrite-relative-links`) for environments without a configured repository remote.

### Execution in Every Task

Before setting a processed `OPEN` task to `DONE`, the following sequence must be followed:
1. Run at least the affected unit tests (`npm run test:unit` focused on changed modules).
2. Run the full build (`npm run build`).
3. Run full verification (`npm run verify`).
4. Only set the task to `DONE` if all commands finish with exit code `0`.

### Rules on Failures

- If build or tests fail, the status in `plan.md` remains `OPEN`.
- Root cause, impact, and next fix step must be documented in the working context before continuing development.
- New features without unit tests and without a passing `verify` chain are considered incomplete.

## Implementation Rules
- No implementation without reference to an `OPEN` task in `plan.md`.
- No task may be set to `DONE` if build or tests fail.
- `AGENTS.md` MAY and SHOULD be updated while working through `plan.md` if the real development workflow changes or is further specified.
- Changes to build, test, lint, verify, or release commands MUST be reflected directly in `AGENTS.md` in the same work step.
- If new scripts or tooling are introduced (e.g., additional test commands), the required commands and execution order in `AGENTS.md` MUST be updated.
- In case of blockers:
  - Keep the task in `plan.md` as `OPEN`.
  - Clearly formulate the next necessary step.

## Definition of Done per Task
- Implementation fulfills the scope of the plan line.
- Build runs successfully.
- Relevant tests run successfully.
- `plan.md` status is updated correctly.

## Conventional Commits

All commits must follow `type(scope): short description` format using imperative tense and keeping subject lines under 72 characters. Allowed types: `feat`, `fix`, `refactor`, `chore`, `docs`, `test`, `perf`. Examples: `feat(agent): implement input.requested flow`, `fix(worker): prevent duplicate session claim`, `refactor(tools): extract github executor`, `docs: update architecture reference`. Add a brief description of what did change or what the new feature/fix is used for.

## MEMORY SYSTEM

All long-lived architectural constraints and non-obvious invariants MUST be stored in `MEMORY.md`.

`MEMORY.md` is a mandatory, persistent knowledge file and MUST be read and respected before making design or implementation decisions.

### Purpose

`MEMORY.md` exists to prevent architectural drift, repeated mistakes, and inconsistent behavior across the system.

It is NOT a scratchpad, todo list, idea collection, or documentation index.

### What qualifies for MEMORY.md

An entry MUST be added ONLY if ALL of the following are true:

1. The rule will very likely still be valid in 6+ months.
2. Violating it would likely introduce a bug, inconsistency, or architectural regression.
3. The constraint is not obvious from simply reading the current code or primary documentation.
4. It affects cross-cutting behavior, invariants, or system contracts.
5. It is actionable as a rule (can be followed or enforced).

### What MUST NOT be added

- Temporary implementation details
- Debugging notes
- File locations or directory descriptions
- Current script names unless they are architectural contracts
- Personal preferences
- Ideas, proposals, or future plans
- Anything likely to change soon

If unsure whether something qualifies: DO NOT add it.

### Format Rules (strict)

- Exactly one bullet per insight
- Exactly one sentence per bullet
- Use normative language: MUST / MUST NOT / ONLY / NEVER
- Write rules, not stories
- No examples, no explanations, no multi-line entries

Example:

- Agent sessions MUST follow append-only event sourcing semantics and MUST NEVER mutate persisted events.
