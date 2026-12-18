# Contributing to Bedrock Tweaks

Thank you for your interest in contributing to Bedrock Tweaks! This document provides guidelines and instructions for contributing.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Making Changes](#making-changes)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Shared Types and Catalog Fields](#shared-types-and-catalog-fields)
- [Branding Guidelines](#branding-guidelines)

## Getting Started

1. Fork the repository
2. Clone your fork locally
3. Set up your development environment (see below)
4. Create a new branch for your changes

## Development Setup

### Prerequisites

- Node.js >= 18
- pnpm 10.x

### Development

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev
```

The web app runs on [http://localhost:3000](http://localhost:3000).

### Local add-on downloads

1. Prepare the [Files workspaces](https://github.com/BedrockTweaks/Files/blob/devel/CONTRIBUTING.md#addons-yarn-monorepo-packages) and run `yarn package:addons` from the Files root. This builds the add-on projects, then checks their archived manifests and UUID references against the shared `.mcpack` files in `addons/dependencies/`.
2. Copy each app's `.env.example` to `.env` if needed. Set `STORAGE_URL` in `apps/api/.env` to the absolute Files root and keep `PRODUCTION=false`. Set `API_URL` and `VITE_API_URL` in `apps/web/.env` to `http://localhost:8000`.
3. Run `pnpm dev` from this repository. Open [Addons](http://localhost:3000/addons) or inspect the [resolved catalog](http://localhost:8000/api/addons). The development API serves icons and generated downloads directly.
4. Choose Wandering Trades and Hermit Trades together and download the selection. The `.mcaddon` should contain a single combined trader pack, its dependencies and the `BedrockTweaks` activation pack. Importing the file back into the picker restores both original choices.

Run `yarn verify:addons` in Files to check existing output. Rebuild with `yarn package:addons` after pack changes. The API reads manifests and icons from `build/<pack>/` and copies the corresponding `dist/<pack>/*.brpak` files into downloads. The API reads shared packs directly from `addons/dependencies/*.mcpack` and expands each required archive into a single folder beside the other packs.

## Making Changes

### Branch Naming

Use descriptive branch names:

- `feature/add-new-pack-type` - New features
- `fix/resolve-download-issue` - Bug fixes
- `docs/update-readme` - Documentation changes
- `refactor/improve-pack-selection` - Code refactoring

### Commit Messages

Follow conventional commit format:

```
type(scope): description

[optional body]
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

Examples:
- `feat(packs): add support for texture pack preview`
- `fix(api): resolve timeout on large pack downloads`
- `docs(readme): update installation instructions`

## Coding Standards

This project uses ESLint for code quality. Key rules:

- **Indentation**: 2 spaces
- **Quotes**: Single quotes for strings
- **Semicolons**: Always required
- **JSX**: Always use curly braces for attributes
- **TypeScript**: No `any` types; explicit return types on functions

Run `pnpm typecheck` and `pnpm lint` before submitting PRs.

## Shared Types and Catalog Fields

`@bt/types` defines the Zod schemas and TypeScript types used by the API and web app. Update the [schema](packages/types/src/schemas.ts) when a catalog field or request payload changes. See the [shared types reference](packages/types/README.md) for the selection, download, share, and import contracts.

Pack metadata is authored in the Files repo. Its contributor guide explains how to author category exclusivity, pack incompatibilities, and combinations that resolve a conflict. [Files contributor guide](https://github.com/BedrockTweaks/Files/blob/devel/CONTRIBUTING.md#pack-compatibility)

## Reporting Issues

Before opening a new issue, please check if there is already an existing issue that addresses your problem.

**For issues related to this codebase** (web app, build system, etc.):
- Check our [Issues](https://github.com/BedrockTweaks/codebase/issues) page
- If not found, open a new issue in this repository

**For issues related to packs** (resource packs, addons, crafting tweaks):
- Check the [Files repository Issues](https://github.com/BedrockTweaks/Files/issues) page
- Open pack-related issues in the Files repository

Provide as much detail as possible, including steps to reproduce the issue and any relevant error messages.

## License

By contributing to Bedrock Tweaks, you agree that your contributions will be licensed under the [License](LICENSE).

## Discord Role

As a token of our appreciation for your contribution, significant contributors will have a @Contributor role in
the [Discord](https://bedrocktweaks.net/discord). This role comes with some additional perks and recognition within the community.

We appreciate your contributions and look forward to your involvement in Bedrock Tweaks!
