# Campus Trust Convocation Portal

A responsive student convocation portal built with React, TypeScript, and Vite.

## Project structure

```text
src/
├── assets/                 Static images imported by the application
├── components/
│   ├── layout/             Application shell components
│   │   ├── Header.tsx
│   │   └── Sidebar.tsx
│   └── ui/                 Reusable, presentation-only UI components
│       └── Icon.tsx
├── config/                 Static configuration and application metadata
│   ├── navigation.ts
│   └── student.ts
├── pages/                  Route-level page components
│   ├── StudentInformationPage.tsx
│   ├── IdentityVerificationPage.tsx
│   ├── PaymentPage.tsx
│   ├── GuestAdditionPage.tsx
│   └── ConvocationPassPage.tsx
├── types/                  Shared TypeScript data contracts
│   └── registration.ts
├── App.css                 Application component styles
├── App.tsx                 Application composition and page selection
├── index.css               Global tokens and reset styles
└── main.tsx                React entry point
```

## Conventions

- Components and pages use PascalCase filenames.
- Configuration, types, and utilities use descriptive lowercase filenames.
- Shared UI stays independent of feature-specific business logic.
- Page state remains inside its page until multiple features need it.
- Shared domain models belong in `src/types`.
- Static navigation and application metadata belong in `src/config`.
- Components use named exports; the root `App` retains its default export.
- Imports are ordered from external packages to internal modules and styles.

As the application grows, each substantial domain can move to
`src/features/<feature-name>/` with its own components, hooks, services, and
types. API calls should be isolated in `src/services` rather than placed
directly in page components.

## Commands

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Application routes

Navigation uses React Router's `BrowserRouter` with the Vite base path
(`/convocation/`). Student pages have clean URLs such as
`/convocation/student-information`, `/convocation/payment`, and
`/convocation/face-verification-result`. Staff sections use
`/convocation/staff/instructions`, `/convocation/staff/roster`,
`/convocation/staff/counter`, and `/convocation/staff/seating`.
Protected routes send visitors to `/convocation/login` and return them to the
requested page after login. The demo session is retained in session storage
across refreshes and the external verification redirect in the same tab.
Signing out clears it; backend authentication remains a separate integration.

The result screen accepts `?status=failed` for the failure preview. The old
`#/face-verification-result` link and `/stepper/success` callback redirect to the
new result route. These are display previews; the backend must validate the
provider's response before treating a verification as complete.

Production hosting must serve `/convocation/index.html` for application URLs
that do not match a real file. For Nginx, use
`try_files $uri $uri/ /convocation/index.html;` inside the `/convocation/`
location. GitHub Pages needs an SPA fallback before clean deep links can be
refreshed there. Vite's development and preview servers provide this fallback.

## One-command deployment

From the `srm_changes` branch, run:

```bash
npm run deploy
```

This runs lint and the production build, commits all pending project changes
with the default message `Deploy UI updates`, pushes `srm_changes`, and triggers
the GitHub Pages workflow.

To provide a custom commit message:

```bash
npm run deploy -- "Update query support flow"
```
