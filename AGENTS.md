# Open Career: shared coding-agent instructions

## Read before work

Read this file, `docs/requirements.md`, `docs/architecture.md`, and `docs/progress.md` before proposing project work. Read applicable API contracts and task handoffs when they exist. Inspect actual files and Git state; do not assume a previous chat's state is current.

This is a junior developer's learning project intended to grow into a public product for real users. Explain the purpose and main result in simple language. Keep responses short and prefer pointers; expand only when necessary to explain a decision, failure, or risk.

## Approval for every step

Before each step:

1. Explain the purpose and why it is needed.
2. List the commands, files, settings, checks, and Git actions involved.
3. Disclose installations, downloads, costs, and external effects, including read-only external requests.
4. Ask for approval and wait. Approval covers only that described step.

An approval may cover a coherent group of explicitly listed operations. Do not repeatedly ask within that approved scope. If scope changes, stop the dependent work and ask again.

Always ask before installations, model downloads, Git initialization or commits, repository creation, pushes, deployments, destructive operations, or changes to shared architecture. Do not treat approval to edit files as approval to commit or push them. Give manual instructions one at a time when the owner must act.

Before contacting LinkedIn, companies, or any person, show the recipients and exact message and obtain explicit approval. Do not enable real external email without approval.

After each approved step:

- Explain the result and relevant changes concisely.
- Report checks actually performed, failures, and skipped checks. Never claim a test passed unless it ran and passed.
- Update `docs/progress.md` whenever project files change, within the approved documentation scope. Disclose any needed expansion of that scope.
- Show the local commit identifier when a commit was approved and completed.
- Propose the next small step and wait again.

## Local environment and costs

- Develop and run from the owner's Windows laptop. Keep project dependencies isolated; avoid global package installations.
- Remote development or hosted execution is a last resort. Before using it, explain what, why, whether it is free, limits and potential charges, and obtain approval.
- GitHub is the intended public source host, not the development runtime. Its creation and use still require the relevant approval.
- No additional paid API usage or paid service without explicit approval. ChatGPT subscription access is not approval for application API spending.
- Start only services needed for the current step. Measure local model quality, speed, RAM, and VRAM before committing to a model.
- The container arrangement in `docs/architecture.md` is provisional. No setup or installation commands have been approved or validated yet.

## Product and data rules

Follow `docs/requirements.md`, especially source permissions, sourced salaries, applicant correction, and human review. Do not fabricate missing fields, skills, salaries, feedback, or evidence.

- Use synthetic data for development and tests.
- Keep secrets, real CVs, uploads, recordings, model weights, dependencies, and build outputs outside Git. Use private runtime storage outside the source tree where practical.
- `.gitignore` is a convenience, not a privacy boundary. Inspect staged content before approved commits; ignore rules do not remove files already tracked.
- Store secrets in ignored local configuration. Commit placeholders only in clearly named example files.
- Keep applicant data private, enforce ownership and role permissions, and test isolation.
- Analyze public or explicitly authorized GitHub repositories read-only initially. Never execute untrusted repository code in the application server.
- Keep employer feedback separate from AI suggestions. AI suitability judgments must not automatically exclude applicants.
- Use the local email console or an approved local inbox during development.

## Code, checks, and Git

- Make small, coherent changes with meaningful tests where behavior warrants them. Cover normal cases, failure cases, and permission/isolation boundaries.
- Mock model calls in ordinary tests. Keep separate AI evaluations for grounding and recommendation usefulness.
- Do not run unapproved installers, scaffolding generators, dependencies, containers, or model downloads as a side effect of verification.
- Document runnable checks only after the corresponding tooling exists. Current phase is documentation only; no application test suite exists.
- Pin and lock dependencies in an approved implementation step, then use those reproducible versions.
- After approval, commit relevant code, tests, and documentation together in a coherent unit. Use frequent meaningful commits, never artificial history or empty/filler commits.
- Inspect the diff and staged filenames before committing. Do not overwrite unrelated work, amend published history, or force-push without specific approval.
- Ask before pushing, even after a local commit is approved.

## Commit message format

Use this single format for every commit title:

```text
filename: Past-tense verb + what changed
```

- Use the actual filename, including its extension. For changes across several files, use the main file's name and summarize the whole change. Include its repository-relative path when needed to distinguish duplicate filenames.
- Start the description with a capitalized past-tense verb, such as `Added`, `Fixed`, `Updated`, `Removed`, or `Refactored`.
- Keep the description concise and accurate. Do not mix present/future tense or add type prefixes such as `feat:` or `docs:`.
- Apply this convention in every feature chat and to integration/merge commit titles when such commits are approved. Do not accept an autogenerated title that breaks it.

Examples:

```text
AGENTS.md: Added shared development rules
jobs.py: Fixed salary validation
test_jobs.py: Added permission checks
README.md: Added project foundation and supporting documentation
```

## Multiple feature chats: future workflow

Parallel feature work is not enabled yet. Do not start feature chats, agents, branches, or worktrees merely because this section exists; obtain approval for their setup and assigned tasks first.

When the foundation and environment are ready:

1. Establish a committed baseline and shared API contracts before splitting dependent work.
2. Give each feature chat a separate local Git worktree and feature branch from an agreed baseline. Do not run concurrent editing chats in the same checkout.
3. Record the task's goal, allowed files, excluded/shared files, contract version, branch, baseline commit, checks, and acceptance criteria in a task handoff under `docs/`.
4. Assign explicit ownership. Shared architecture, schemas/migrations, API contracts, dependency locks, infrastructure, and workflow changes require coordination through the integration chat before editing.
5. Give concurrently running stacks unique ports, Compose project names, database instances/volumes, and private test storage as needed. Never share a mutable test database between chats.
6. Worktrees isolate source files; they are not security sandboxes and do not isolate services automatically. Ignored files and dependencies may need separate setup. Never copy real secrets into handoffs.
7. Commit each chat's task-specific results, checks, and limitations in its handoff. Avoid concurrent edits to the same progress file; the integration chat owns `docs/progress.md` during parallel work.
8. Review and integrate one branch at a time, run relevant checks against the combined result, and update progress. Bring shared document/contract updates into other branches explicitly; worktree files do not synchronize live.

New chats should use checked-in instructions and handoffs rather than assume access to other chats' conversation history. Local Git/worktrees do not require a GitHub repository. The owner can approve GitHub publication separately.
