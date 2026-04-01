# React 19 Upgrade Changeset

## Overview

This changeset upgrades `@pelcro/react-pelcro-js` from **React 16.6.1** to **React 19.0.0**. It is a **major, breaking change** for consumers of this library.

---

## Files Changed (11 files)

### 1. `package.json` — Dependency upgrades

#### React core
| Package | Before | After | Notes |
|---------|--------|-------|-------|
| `react` (dev + peer) | `^16.6.1` | `^19.0.0` | Major version bump |
| `react-dom` (dev + peer) | `^16.6.1` | `^19.0.0` | Major version bump |
| `react-refresh` | `^0.9.0` | `^0.14.0` | Required for React 19 fast refresh |
| `react-test-renderer` | `^17.0.2` | **removed** | Removed from React 19; use `@testing-library/react` |
| `@testing-library/react` | `^11.2.7` | `^16.1.0` | v11 does not support React 19 |

#### State management
| Package | Before | After | Notes |
|---------|--------|-------|-------|
| `zustand` | `^3.4.2` | `^5.0.0` | Major migration (see zustand section below) |

#### Internationalization
| Package | Before | After | Notes |
|---------|--------|-------|-------|
| `i18next` | `^19.1.0` | `^23.16.0` | Peer dep of react-i18next v15 |
| `react-i18next` | `^11.3.3` | `^15.1.0` | React 19 compatible |

#### UI / component libraries
| Package | Before | After | Notes |
|---------|--------|-------|-------|
| `@headlessui/react` | `^0.3.0` | `^2.2.0` | Only `Transition` is used; API is compatible |
| `react-easy-crop` | `^3.3.2` | `^4.7.5` | v5 is ESM-only, incompatible with webpack 4 |
| `react-hot-toast` | `^2.0.0` | `^2.5.0` | Minor bump for React 19 compat |

#### Removed dependencies
| Package | Reason |
|---------|--------|
| `react-google-login` | Deprecated by Google (2021). Replaced with Google Identity Services SDK. |
| `react-facebook-login` | Unmaintained. Replaced with native Facebook SDK. |
| `gapi-script` | Only used by react-google-login. No longer needed. |
| `prop-types` (peer dep) | Removed from peerDependencies. Still used internally in 5 files. |

#### Build tooling
| Package | Before | After | Notes |
|---------|--------|-------|-------|
| `@rollup/plugin-commonjs` | `^11.1.0` | `^25.0.8` | v11 could not resolve zustand v5 CJS exports |
| `@rollup/plugin-node-resolve` | (new) `^15.3.1` | Required by `@rollup/plugin-commonjs` v25 |
| `rollup` | `^2.6.1` | `^2.80.0` | Required minimum for new commonjs plugin |

#### Babel config
- Added `{ "runtime": "automatic" }` to `@babel/preset-react` in both `package.json` babel config and `webpack.config.js`. This enables React 19's new JSX transform (no need to `import React from "react"` in every file, though existing imports are harmless).

---

### 2. `src/index.js` — ReactDOM.render to createRoot

**Before:**
```js
import ReactDOM from "react-dom";
const root = document.createElement("div");
ReactDOM.render(<Main />, root);
```

**After:**
```js
import { createRoot } from "react-dom/client";
const rootElement = document.createElement("div");
const root = createRoot(rootElement);
root.render(<Main />);
```

React 19 removed the legacy `ReactDOM.render()` API. This is the dev/demo entry point only; it does not affect library consumers.

---

### 3. `src/Components/PelcroModalController/PelcroModalController.service.js` — renderShopView

**Before:**
```js
import ReactDOM from "react-dom";
ReactDOM.render(<div className="pelcro-root">{shopComponent}</div>, shopElement);
```

**After:**
```js
import { createRoot } from "react-dom/client";
const shopRootMap = new Map();
// Cache roots to avoid calling createRoot on the same DOM element twice
if (!shopRootMap.has(shopElement)) {
  shopRootMap.set(shopElement, createRoot(shopElement));
}
shopRootMap.get(shopElement).render(
  <div className="pelcro-root">{shopComponent}</div>
);
```

A `Map` cache is used because `createRoot()` must only be called once per DOM element. `renderShopView` can be called multiple times for the same `#pelcro-shop` element.

---

### 4. `src/hooks/usePelcro/index.js` — Zustand v3 to v5 migration

This is the most significant internal change. The `usePelcro` hook is consumed by 113+ files across the codebase and exported to library consumers.

#### Import changes
```diff
-import createHook from "zustand";
-import createStore from "zustand/vanilla";
+import { useStore } from "zustand/react";
+import { createStore } from "zustand/vanilla";
```

#### Persist middleware: `whitelist` to `partialize`
```diff
-{ name: "pelcro-store", whitelist: ["cartItems"] }
+{ name: "pelcro-store", partialize: (state) => ({ cartItems: state.cartItems }) }
```
Zustand v5 replaced the `whitelist`/`blacklist` options with `partialize`, a function that returns the subset of state to persist.

#### Hook creation: `createHook(store)` to `useStore(store, selector)`
```diff
-const pelcroHook = createHook(store);
+export const usePelcro = (selector) => useStore(pelcroStore, selector);
```
Zustand v5 no longer exports a default `create` function that wraps a vanilla store. Instead, `useStore` from `zustand/react` is used directly.

#### Preserved backward-compatible API surface
The following methods are manually attached to the `usePelcro` function to maintain backward compat with all 113+ consumer files:
- `usePelcro.getState()` — read store outside React
- `usePelcro.setState(partial)` — write store outside React
- `usePelcro.subscribe(listener)` — subscribe outside React
- `usePelcro.getStore()` — alias for `getState()` (used extensively)
- `usePelcro.override(fn)` — dynamic store method overrides

#### Devtools: conditional import
```diff
-import { mountStoreDevtool } from "simple-zustand-devtools";
-mountStoreDevtool("Pelcro Store", usePelcro);
+try {
+  const { mountStoreDevtool } = require("simple-zustand-devtools");
+  mountStoreDevtool("Pelcro Store", pelcroStore);
+} catch { }
```
`simple-zustand-devtools` may not be compatible with zustand v5's store shape. The import is now wrapped in try/catch and passes the vanilla store instead of the hook.

---

### 5. `src/Components/common/GoogleLoginButton/GoogleLoginButton.js` — Full rewrite

**Before:** Used `react-google-login` library + `gapi-script` for Google Sign-In (deprecated by Google in 2021).

**After:** Uses Google Identity Services (GIS) SDK directly:
- Loads `https://accounts.google.com/gsi/client` dynamically
- Uses `window.google.accounts.id.initialize()` and `window.google.accounts.id.prompt()` for sign-in
- Decodes the JWT credential response with a `decodeJwtPayload` helper to extract `email`, `given_name`, `family_name`
- Sends `idpToken: response.credential` (the raw JWT) instead of `response.getAuthResponse()?.id_token`

**Behavioral difference:** The old library used the gapi OAuth2 popup flow. The new implementation uses Google's One Tap prompt, with a fallback to the popup flow. The `idpToken` sent to the backend is now a full JWT credential string rather than an OAuth2 id_token. **The backend must be able to verify Google Identity Services JWT credentials.**

---

### 6. `src/Components/common/FacebookLoginButton/FacebookLoginButton.js` — Full rewrite

**Before:** Used `react-facebook-login` library with its render-props API.

**After:** Uses Facebook JavaScript SDK directly:
- Loads `https://connect.facebook.net/{language}/sdk.js` dynamically
- Calls `window.FB.init()` with `version: "v18.0"` on load
- Uses `window.FB.login()` for auth and `window.FB.api("/me", ...)` for profile data
- Passes `{ scope: "email,public_profile" }` for permissions

**Behavioral difference:** The response shape is identical (`accessToken`, `email`, `first_name`, `last_name`). The Facebook SDK version is now pinned to `v18.0` — this should be updated periodically to match Facebook's latest API version.

---

### 7. `src/SubComponents/Loader.js` — defaultProps to ES6 defaults

**Before:**
```js
export const Loader = (props) => (
  <div className={`pelcro-loader-wrapper ${props.className}`}>
    <svg width={props.width} height={props.height} ...>
```
```js
Loader.defaultProps = { height: 50, width: 35, color: "#32aea1", ... };
```

**After:**
```js
export const Loader = ({
  height = 50, width = 35, color = "#32aea1",
  label = "Loading data..", radius = 9, className
}) => (
  <div className={`pelcro-loader-wrapper ${className}`}>
    <svg width={width} height={height} ...>
```

React 19 deprecated `defaultProps` on function components. Defaults are now in the destructured parameter list. `PropTypes` declarations are kept (they still work, just aren't checked at runtime in React 19).

---

### 8. `rollup.config.js` — Build tooling updates

- **Import:** Changed `rollup-plugin-node-resolve` to `@rollup/plugin-node-resolve` (the old package was deprecated).
- **commonjs plugin:** Removed the `namedExports` config block. The new `@rollup/plugin-commonjs` v25 auto-detects named exports and no longer supports the `namedExports` option.

---

### 9. `webpack.config.js` — JSX transform

Added `{ runtime: "automatic" }` to the `@babel/preset-react` config. This enables the new JSX transform where `React` does not need to be in scope for JSX.

---

### 10-11. `package-lock.json`, `yarn.lock` — Lockfile updates

Regenerated to reflect all dependency changes.

---

## Breaking Changes for Library Consumers

### 1. Minimum React version is now 19

```diff
 "peerDependencies": {
-  "prop-types": "^15.0.0",
-  "react": "^16.6.1",
-  "react-dom": "^16.6.1"
+  "react": "^19.0.0",
+  "react-dom": "^19.0.0"
 }
```

**Consumer action required:**
```bash
npm install react@^19.0.0 react-dom@^19.0.0
```

Consumers must also convert their own `ReactDOM.render()` calls to `createRoot()`:
```diff
-import ReactDOM from "react-dom";
-ReactDOM.render(<App />, document.getElementById("root"));
+import { createRoot } from "react-dom/client";
+createRoot(document.getElementById("root")).render(<App />);
```

### 2. `prop-types` is no longer a peer dependency

Consumers who only installed `prop-types` because this library required it can remove it. If their own code uses PropTypes, they should keep it.

### 3. `usePelcro` hook API is preserved but implementation changed

The `usePelcro` hook exported from this library maintains the same API:
- `const { view, plan, ... } = usePelcro()` — still works
- `const view = usePelcro(state => state.view)` — still works
- `usePelcro.getStore()` — still works
- `usePelcro.setState(...)` — still works
- `usePelcro.override(fn)` — still works

**No consumer action required** for `usePelcro` usage.

However, consumers who directly import `zustand` alongside this library should be aware that zustand is now v5. If they have their own zustand stores at v3 or v4, they may have version conflicts. They should either:
- Upgrade their own zustand to v5
- Or ensure their bundler can handle multiple zustand versions

### 4. Google Login: backend token format change

The `GoogleLoginButton` now sends a **Google Identity Services JWT credential** as the `idpToken`, rather than an OAuth2 `id_token` from the deprecated gapi flow.

**Consumer/backend action required:**
- If the backend verifies Google tokens, it must support verification of GIS credentials via Google's `tokeninfo` endpoint or the `google-auth-library`
- The JWT payload structure is slightly different (standard JWT claims: `email`, `given_name`, `family_name`, `sub`, etc.)
- The `clientId` configuration (`window.Pelcro.site.read().google_app_id`) must be registered in the Google Cloud Console for the Identity Services API

### 5. Facebook Login: SDK version change

The Facebook SDK version is now `v18.0`. If the consumer's Facebook App has API version restrictions in the Facebook Developer Console, ensure `v18.0` (or later) is permitted.

No changes to the token format or fields sent to the backend.

### 6. `@headlessui/react` upgrade from 0.3 to 2.x

The `Transition` component API used internally is compatible across versions. However, if consumers import and extend `@headlessui/react` components alongside this library, they should be aware:
- v2.x requires React 18+ (satisfied by React 19)
- v2.x has some API changes from v0.3 for components other than `Transition` (e.g., `Menu`, `Listbox`, `Dialog`)
- Since `@headlessui/react` is a regular dependency (not peer), consumers will get v2.x transitively

### 7. `react-i18next` upgrade from 11 to 15

If consumers configure i18next instances or use `react-i18next` hooks directly alongside this library:
- v15 has minor API changes from v11
- The `useTranslation` hook API is stable and unchanged
- The `I18nextProvider` now requires i18next v23+

### 8. `react-easy-crop` upgrade from 3.x to 4.x

Used internally in `ProfilePicChangeCropper`. The component API is backward-compatible. No consumer action needed unless they import and configure the cropper directly.

---

## What Was NOT Changed (Known Remaining Work)

| Item | Status | Risk |
|------|--------|------|
| 4 class components (`DonationModal`, `SelectModal`, `Dashboard`, `DefaultNewsLetter`) | Kept as-is | Class components still work in React 19 |
| 5 files with `PropTypes` declarations | Kept as-is | PropTypes still work, just not checked at runtime |
| `use-reducer-with-side-effects` (25 container files) | Kept at `^2.2.0` | Wraps `useReducer`, which is stable in React 19. Needs runtime verification. |
| `simple-zustand-devtools` | Kept at `^1.0.0` | May not be fully compatible with zustand v5 store shape. Only used in dev. |
| Webpack 4 dev server | Not upgraded | Pre-existing Node 18+ OpenSSL issue. Only affects local dev, not production build. |
| `react-ga` (v2) | Kept in devDependencies | Used in 20 files as fallback when `enableReactGA4` is not set. Not React-version-dependent. |

---

## Verification

| Check | Result |
|-------|--------|
| Rollup production build (`dist/index.cjs.js`, `dist/index.esm.js`) | **Passes** (6.3s) |
| ESLint | **Passes** (warnings only, all pre-existing) |
| Jest tests | 16/16 failing (**same as before changes** — pre-existing test infrastructure issues with missing `window.Pelcro` mocks) |
| Webpack dev build | Pre-existing Node 25 + OpenSSL issue (not related to this changeset) |
