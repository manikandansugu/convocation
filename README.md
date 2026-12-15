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

The public application URL is `https://convocation.demosrmt.com/`.
Navigation uses React Router's `BrowserRouter` with the Vite base path `/`.
Student pages have clean URLs such as `/student-information`, `/payment`, and
`/face-verification-result`. Staff sections use `/staff/instructions`,
`/staff/roster`, `/staff/counter`, and `/staff/seating`.
Protected routes send visitors to `/login` and return them to the
requested page after login. Student sign-in uses the convocation login API.
Redux Persist retains the auth slice in session storage at `persist:auth`;
`state.auth.loginResponse` contains the complete, unchanged API response,
including tokens, profile, permissions and location data. Selectors map profile
fields for display without modifying the response. Missing fields show
“Not provided”; degree IDs are not interpreted as degree names.
`PersistGate` waits for session rehydration before routing. The session survives
refreshes and the external verification redirect in the same tab. Signing out
clears the persisted login response. Legacy login-response storage is migrated
on startup and superseded manual session keys are removed.

The result screen reads all callback query parameters and exchanges the IDVS
authorization code with `POST /api/convocationexchangecode`. It uses the token
and student profile from the persisted login response; credentials and codes
are never hardcoded. `state.auth.verification.params` retains the callback
parameters and `state.auth.verification.response` retains the complete JSON
response. Loading and failure states do not expose Continue to Payment.
The old `#/face-verification-result` link and `/stepper/success` callback redirect
to the same result route.

The exchange request's `redirectURL` is shared with the IDVS authorization URL
and must be the exact registered callback. `referenceId`, `firstName`, and
`gender` come from the student profile; `facultyId` is `0` for students.
`dataset_name` uses the profile value if supplied, otherwise an empty string;
the backend must provide the dataset name if the provider requires one.
An authorization code is only submitted once per persisted attempt, including
React Strict Mode, refreshes, and failures. An interrupted request requires a
new camera verification rather than replaying a potentially consumed code.
The exchange response includes `responseCode`, `responseMessage`,
`photoSavedStatus`, `photoBase64`, and `onetoonematching`. On the result route,
only `onetoonematching === true` shows success and Continue to Payment;
`false` shows failure and retry actions, even if `responseCode` is `SUCCESS`.
A missing or non-boolean match flag is treated as an unrecognized result and
does not enable Continue to Payment.

Register `https://convocation.demosrmt.com/face-verification-result` as an allowed
redirect URI in the IDVS client configuration.

Production hosting must serve `/index.html` for application URLs
that do not match a real file. For Nginx, use
`try_files $uri $uri/ /index.html;` inside the `/`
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
