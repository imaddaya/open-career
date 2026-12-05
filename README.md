# Open Career

Open Career is a planned worldwide platform for job discovery, truthful applicant profiles, private application tracking, and evidence-based career guidance, with participating employers providing application status and useful feedback.

The project is intended for real users and public development. It is currently at the documentation stage. Local Git is initialized on `main`; there is no runnable application or configured development environment yet.

## Start here

- [Agent instructions](AGENTS.md): approval rules, verification, and collaboration.
- [Requirements](docs/requirements.md): product purpose, constraints, and future scope.
- [Architecture](docs/architecture.md): provisional stack, local setup, and unresolved checks.
- [Progress](docs/progress.md): completed work, evidence, and the next approval step.

## Development approach

- Develop and run on the owner's Windows laptop, using isolated dependencies.
- Start only services required for the current step.
- Use Ollama for application AI initially; select a model only after local evaluation.
- Use synthetic data. Keep secrets, real CVs, uploads, recordings, model weights, dependencies, and build outputs outside Git.
- Obtain approval before each step, including installations, downloads, Git actions, and remote effects.
- Make small, meaningful commits after approved changes and checks. Never create filler commits to inflate activity.

## Planned repository layout

These directories are planned; application folders will be created in later approved steps.

```text
frontend/              Website and frontend tests
backend/               Django models, accounts, APIs, permissions, tasks, tests
ai/                    Reusable Python package: providers, analysis, prompts, evaluations
docs/                  Requirements, architecture, contracts, decisions, progress, handoffs
infra/                 Development and deployment configuration
.github/workflows/     Approved automated checks
```

The intended public GitHub repository is `imaddaya/open-career`. It has not been created in this workflow, and no remote is configured. Future commits, GitHub repository creation, and pushing require the corresponding approvals.

## Running the project

There are no installation or startup commands yet. Do not install dependencies from this document. Environment instructions will be added after prerequisite checks and approval.

## Contributing and licensing

Contribution and licensing policies have not been selected yet. They must be agreed before inviting external contributions; intended public visibility alone does not grant a software license.
