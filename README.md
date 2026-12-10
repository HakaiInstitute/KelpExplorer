# Kelp Explorer

A React-based interactive map application for exploring kelp data using Mapbox GL and D3 visualizations.

## Tech Stack

- React 18
- Vite
- Mapbox GL
- D3.js
- Material-UI
- React Router

## Getting Started

### Prerequisites

- Node.js and npm installed

### Installation

```bash
npm install
```

### Development

Run the development server:

```bash
npm run dev
```

## Deployment

### Automated CI/CD Workflows

The repository uses GitHub Actions for automated deployments:

#### Development Deployment

The `dev` branch is automatically deployed to a persistent development environment:

- **Dev URL**: [https://dev.d3w08r4jky7ebf.amplifyapp.com](https://dev.d3w08r4jky7ebf.amplifyapp.com)
- **Trigger**: Push to `dev` branch
- **Manual Trigger**: Available via Amplify UI

#### Production Deployment

The `main` branch is automatically deployed to production:

- **Production URL**: [https://kelpexplorer.hakai.org](https://kelpexplorer.hakai.org)
- **Trigger**: Push to `main` branch (typically via merging `dev` to `main`)
- **Manual Trigger**: Available via Amplify UI

#### PR Preview Deployments

When you open a pull request against the `dev` or `main` branch, a preview deployment is automatically created:

- **Preview URL**: `https://pr-<number>.d3w08r4jky7ebf.amplifyapp.com` (links are posted in the in PR when built)
- **Automatic Updates**: Preview rebuilds on every push to the PR
- **Automatic Cleanup**: Preview is deleted when PR is closed/merged

The preview URL will be posted as a comment on your PR.

### Manual Deployment (Local Testing)

For local testing, you can still deploy manually:

```bash
npm run deploy
```

**Warning**: Manual deployments may interfere with automated deployments. Use only for local testing purposes.

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint
- `npm run deploy` - Deploy to GitHub Pages (builds automatically)

## Licence

The source code is licensed under the [Apache License 2.0](LICENSE). Copyright 2025–2026 Hakai Institute; see [NOTICE](NOTICE).

The licence does not cover the Hakai Institute's name, logos or other marks, partner logos, photographs or the datasets in this repository. Public deployments of a fork must remove Hakai branding and must not suggest they are run by or affiliated with the Hakai Institute. See [TRADEMARKS.md](TRADEMARKS.md).
