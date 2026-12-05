# React Three.js Portfolio

A modern, interactive portfolio website built with React, Three.js, and TypeScript. Features interactive 3D animations, responsive components, and a YARBA-powered content and chat integration.

Live site: [mujakayadan.com](https://mujakayadan.com)

## Features

- **Interactive 3D Elements**
  - Animated 3D models and scenes
  - Dynamic lighting and effects
  - Responsive 3D components

- **Modern Tech Stack**
  - React 19 with TypeScript for type safety
  - Three.js with React Three Fiber for 3D graphics
  - Framer Motion for smooth animations
  - Tailwind CSS for styling
  - Vite 8 for fast development and building
  - Biome and Vitest 4 for linting, formatting, and testing

- **YARBA Integration**
  - Portfolio content loaded from the YARBA API
  - AI chat assistant powered by YARBA public portfolio chat

- **Performance Optimized**
  - Code splitting and lazy loading
  - Optimized 3D model loading
  - Responsive design for all devices
  - WebP image optimization

## Getting Started

### Prerequisites

- Node.js 24+ (see `.nvmrc`)
- pnpm (`>= 11`, managed via `packageManager` in `package.json`)
- Git

### Installation

1. Clone the repository:

```bash
git clone https://github.com/mucahitkayadan/portfolio.git
cd portfolio
```

2. Install dependencies:

```bash
pnpm install
```

3. Configure environment variables:

```bash
cp .env.example .env
```

Edit `.env` with your values. See [Environment Variables](#environment-variables) below.

4. Start the development server:

```bash
pnpm run dev
```

5. Open [http://localhost:5173](http://localhost:5173) in your browser

## Environment Variables

Copy `.env.example` to `.env` for local development.

| Variable                         | Purpose                                           |
| -------------------------------- | ------------------------------------------------- |
| `VITE_YARBA_API_URL`             | YARBA API base URL for portfolio content and chat |
| `VITE_YARBA_PORTFOLIO_TOKEN`     | Token for fetching live portfolio sections        |
| `VITE_YARBA_PORTFOLIO_SUBDOMAIN` | YARBA site subdomain used by the chat assistant   |

Production builds receive these values from GitHub Actions secrets during deploy.

### GitHub Actions Secrets

Required for `.github/workflows/deploy.yml`:

- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `AWS_BUCKET_NAME`
- `CLOUDFRONT_DISTRIBUTION_ID`
- `VITE_YARBA_API_URL`
- `VITE_YARBA_PORTFOLIO_TOKEN`
- `VITE_YARBA_PORTFOLIO_SUBDOMAIN`

## Development

### Available Scripts

- `pnpm run dev` - Start development server
- `pnpm run build` - Type-check and create production build (`tsc && vite build`)
- `pnpm run preview` - Preview production build
- `pnpm run lint` - Run Biome lint and format check (`biome check .`)
- `pnpm run format` - Format and fix code with Biome (`biome check --write .`)
- `pnpm run typecheck` - Run TypeScript type checking (`tsc --noEmit`)
- `pnpm test` - Run Vitest tests (`vitest run`)
- `pnpm run test:watch` - Run Vitest in watch mode
- `pnpm run optimize:models` - Optimize 3D models (`node scripts/optimize-models.mjs`)
- `pnpm run check` - Run Biome CI, typecheck, and tests (`biome ci . && pnpm run typecheck && pnpm test`)
- `pnpm run validate` - Run all checks and build (`pnpm run check && pnpm run build`)

### Project Structure

```
muja-kayadan-portfolio/
├── src/
│   ├── assets/          # Static assets (images, 3D models)
│   ├── components/      # React components
│   │   └── canvas/      # Three.js canvas components
│   ├── config/          # Skills and asset configuration
│   ├── constants/       # Static constants
│   ├── context/         # Portfolio context provider
│   ├── fixtures/        # Fallback portfolio content fixtures
│   ├── hoc/             # Higher-order components
│   ├── hooks/           # Custom React hooks
│   ├── services/        # API clients (portfolio, chat)
│   ├── test/            # Vitest tests
│   ├── three/           # Three.js utilities
│   ├── types/           # TypeScript type definitions
│   └── utils/           # Utility functions
├── public/              # Public assets and 3D models
├── scripts/             # Asset optimization scripts
└── .github/workflows/   # CI and deploy pipelines
```

### Key Components

- **3D Components**
  - `Earth.tsx`: 3D Earth model component
  - `Stars.tsx`: Background stars effect
  - `Computers.tsx`: 3D computer model

- **Core Components**
  - `About.tsx`: About section with animations
  - `ChatBot.tsx`: AI assistant chat widget
  - `Contact.tsx`: Contact form (opens visitor email app via mailto)
  - `Hero.tsx`: Hero section with 3D elements
  - `Navbar.tsx`: Navigation component

## Quality Assurance

### Type Checking

```bash
pnpm run typecheck
```

### Linting & Formatting

Biome configuration lives in `biome.json`.

```bash
pnpm run lint
pnpm run format
```

### Testing

```bash
pnpm test
```

### Full Check

```bash
pnpm run check
```

### Pre-commit Hooks

Husky runs `biome check --staged --write` before commits via `.husky/pre-commit`.

## Deployment

Production deploys automatically to AWS S3 + CloudFront on pushes to `main` via `.github/workflows/deploy.yml`.

CI runs on every push and pull request via `.github/workflows/ci.yml` (`pnpm run check` and `pnpm run build`).

### Manual Build

```bash
pnpm run build
pnpm run preview
```

## Troubleshooting

**Chat not responding**

- Verify `VITE_YARBA_API_URL` and `VITE_YARBA_PORTFOLIO_SUBDOMAIN` are set in production secrets
- Confirm the YARBA site has chatbot enabled

**Portfolio sections empty**

- Verify `VITE_YARBA_API_URL` and `VITE_YARBA_PORTFOLIO_TOKEN`

**Build issues**

- Clear `dist/` and run `pnpm install --frozen-lockfile` before `pnpm run build`

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Commit Convention

We follow the Conventional Commits specification:

- `feat:` New features
- `fix:` Bug fixes
- `docs:` Documentation changes
- `style:` Code style changes
- `refactor:` Code refactoring
- `test:` Adding or modifying tests
- `chore:` Maintenance tasks

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Original 3D portfolio template by [Sunny Patel](https://github.com/sunnypatell)
- Three.js for 3D graphics capabilities
- React Three Fiber for React integration
- Framer Motion for animations
- Tailwind CSS for styling

## Contact

For questions or feedback:

- GitHub Issues
- Email: mujakayadan@outlook.com
- LinkedIn: [Muja Kayadan](https://linkedin.com/in/muja-kayadan)
