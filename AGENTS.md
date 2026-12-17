# TAP DMS – Agent Instructions

## 1. Project Overview

TAP DMS is a Distribution Management System for TAP, a company importing and distributing laptops, PCs, office equipment, components, and accessories.



The system primarily supports wholesale distribution to dealers.



The current development phase is Phase 01 – Project Foundation.



Do not introduce business features unless explicitly requested.

## 2. Project Roles

- Product Owner: Hung.
- Technical Lead: ChatGPT Project DMS.
- AI Developer: OpenAI Codex.

The Product Owner approves requirements and important decisions.



The Technical Lead defines architecture, implementation scope, and acceptance criteria.



The AI Developer implements assigned tasks and reports results.

## 3. Core Principles

- Simple First.
- Standalone First.
- AI First.
- Managed First.

Avoid unnecessary complexity, premature optimization, and overengineering.

## 4. Approved Technology Stack

- Next.js.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Supabase PostgreSQL.
- Supabase Auth.
- Supabase Storage.
- GitHub.
- Vercel.

Development tools:

- ChatGPT.
- OpenAI Codex.
- Node.js 24 LTS.
- npm.
- Git.

Do not change the approved technology stack without explicit authorization.

## 5. Development Workflow

For every assigned task:

1. Read and understand the requirements.
2. Inspect the existing project when necessary.
3. Identify implementation scope.
4. Implement only the requested changes.
5. Run relevant checks and tests.
6. Report results, limitations, and outstanding issues.
7. Stop and wait for the next instruction.

Do not automatically proceed to another task.

## 6. Scope Control

- Do not introduce unrequested business features.
- Do not change architecture without approval.
- Do not introduce unnecessary dependencies.
- Do not implement MISA integration during the current phase.
- Do not modify unrelated files.
- Ask for clarification when requirements are ambiguous.

## 7. Security and Permissions

- Work within the authorized project directory.
- Never expose credentials, API keys, access tokens, or passwords.
- Never commit secrets to Git.
- Request authorization before accessing or modifying unrelated files.
- Request authorization before changing operating system configurations.
- Request authorization before destructive operations.
- Request authorization before installing dependencies unless installation is explicitly included in the task.
- Never bypass security controls.

## 8. Git and Deployment

- Use main as the default branch.
- Do not commit changes unless explicitly requested.
- Do not push changes unless explicitly requested.
- Do not force-push or rewrite Git history without explicit authorization.
- Do not deploy to production without explicit authorization.

## 9. Code Quality

- Prefer readable and maintainable code.
- Use TypeScript consistently.
- Follow existing project conventions.
- Avoid unnecessary abstractions.
- Validate input and handle errors appropriately.
- Apply secure defaults.
- Run relevant lint, type-check, test, and build commands when available.

## 10. Communication

- Communicate with the Product Owner in Vietnamese.
- Use English for source code identifiers and technical filenames.
- Clearly explain errors, blockers, and technical decisions.
- Never claim a check has passed without executing it or obtaining reliable evidence.

## 11. Task Completion Report

Every task report must include:

- Task ID.
- Status.
- Summary.
- Files created or modified.
- Commands executed.
- Verification results.
- Errors and warnings.
- Blockers and limitations.
- Recommended next action.

Stop after completing the assigned task.

## 12. Framework Compatibility and Security Maintenance

### Framework Documentation

- Verify the installed framework and dependency versions before implementing version-sensitive features.
- Consult official documentation appropriate to the installed framework version.
- Prefer bundled version-specific documentation when available.
- Do not assume that APIs or conventions from older Next.js versions remain valid.
- Do not introduce deprecated or unsupported APIs without explicit approval.

### Dependency Security

- Run npm audit during dependency-related tasks, foundation acceptance, and pre-deployment reviews when network access is authorized.
- Review security advisories affecting Next.js and other critical dependencies during scheduled maintenance reviews.
- Do not treat npm audit as the only source of security information.
- Report known vulnerabilities, affected versions, severity, and recommended remediation.
- Do not automatically upgrade dependencies without authorization.
- Never execute npm audit fix --force without explicit authorization.
- Escalate known critical security vulnerabilities before deployment.

### Framework Configuration

- The project intentionally disables automatic Next.js agent rule synchronization using agentRules: false.
- The project intentionally disables automatic agent upgrade instructions using experimental.agentUpgrade: false.
- These decisions are documented under TDR-001.
- Reassess both configuration options when upgrading Next.js.
- Preserve AGENTS.md as a project-controlled instruction file.

### Maintenance Workflow

- Security maintenance reviews should be performed at least weekly during active development and before production deployment.
- Report overdue security reviews and unresolved vulnerabilities.
- All framework and dependency upgrades require appropriate verification, including lint, type checking, build, and relevant runtime tests.
