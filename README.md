# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.
You can also try [the experimental native React Compiler support in plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md#rust-react-compiler) by using `compiler: true` in the plugin options instead of using the Babel plugin.

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.node.json", "./tsconfig.app.json"],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
]);
```

You can also install the [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from "eslint-plugin-react-x";
import reactDom from "eslint-plugin-react-dom";

export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs["recommended-typescript"],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.node.json", "./tsconfig.app.json"],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
]);
```

## Cloudflare D1 channel catalog

The production channel list is served from Cloudflare D1 through the Pages
Function at `/api/channels`. Local Vite development continues to use Convex.
The D1 rows retain the Convex channel and category IDs so existing favorites,
history, and guide references continue to work.

### Capacitor Android

The bundled Android app requests Pages APIs from
`https://ip-tv-42j.pages.dev`; web builds continue using same-origin `/api/...`
routes. Pages Functions allow the Capacitor Android WebView origin
(`https://localhost`) for these API requests. After changing frontend code, run
`npm run build` and `npx cap sync android` before rebuilding the app in Android
Studio. Convex continues to provide authentication, categories, and user data;
the production channel catalog remains served by D1.

For Android sign-in and sign-out, register
`com.mediadocktv.iptv://auth/callback` as a custom redirect URI in the Hercules
OIDC client. The app receives that deep link and completes the callback inside
its WebView. Do not use `https://localhost/auth/callback` for the external
browser return; that URL points to the phone itself, where no server is running.

### Initial setup

1. Create a D1 database in Cloudflare and note its **database name**.
2. In the Pages project, add a D1 binding named `DB` pointing to that database.
   Configure the binding in both production and preview environments, then
   redeploy. The binding name (`DB`) is not the database name used by Wrangler.
3. Authenticate Wrangler, set the database name to the exact name shown in
   Cloudflare, and apply the schema. For example, if the database is named
   `db1`, run these commands in the same PowerShell window:

   ```powershell
   npx wrangler login
   $env:D1_DATABASE_NAME = "db1"
   npm run d1:migrate
   ```

4. In the app's channel manager, import
   `https://iptv-org.github.io/iptv/index.category.m3u` into Convex. When the
   import completes, download the D1 catalog snapshot. This step creates the
   JSON file; importing into Convex alone does not populate D1.
5. From the project root, copy the downloaded JSON file into the project
   directory, set the same database name if you opened a new PowerShell window,
   and import it:

   ```powershell
   $env:D1_DATABASE_NAME = "db1"
   npm run d1:import -- ./iptv-channel-catalog.json
   ```

The import uses a versioned catalog ID, copies the active catalog into it, adds
new channel records, then switches the active catalog only after all rows are
written. Existing channel IDs and rows are preserved. In the Admin page, import
each additional playlist separately and download its snapshot; run `d1:import`
for each snapshot. For example, to add the Kenya and Africa playlists:

1. Import `https://iptv-org.github.io/iptv/countries/ke.m3u` in Admin and
   download its snapshot.
2. Move the downloaded snapshot to a unique filename, then import it into D1:

   ```powershell
   $env:D1_DATABASE_NAME = "db1"
   Move-Item "$env:USERPROFILE\Downloads\iptv-channel-catalog.json" ".\kenya-channel-catalog.json"
   npm run d1:import -- .\kenya-channel-catalog.json
   ```

3. Import `https://iptv-org.github.io/iptv/regions/afr.m3u` in Admin and
   download its snapshot.
4. Move and import the second snapshot:

   ```powershell
   Move-Item "$env:USERPROFILE\Downloads\iptv-channel-catalog.json" ".\africa-channel-catalog.json"
   npm run d1:import -- .\africa-channel-catalog.json
   ```

The importer skips channel IDs already in the active catalog, so importing
overlapping playlists does not replace existing entries. Convex also detects
exact duplicate stream URLs and assigns each new channel a number after the
current highest channel number. The `by_stream_url` Convex index is required
for this behavior; deploy the updated Convex functions/schema before importing
additional playlists. Do not rerun `d1:migrate` unless a new migration is
provided. Confirm D1 shows the `channels` and `catalog_metadata` tables and
nonzero rows after importing. The downloaded snapshot contains public channel
metadata and stream URLs; keep it out of source control.

Set `D1_DATABASE_NAME` to the same database name for both migration and import;
otherwise Wrangler may target a different database from the one bound to Pages.

### Playback reliability monitoring

The player records metrics only when a viewer selects a channel. It does not
probe the catalog in the background. Reports are aggregated by channel, provider
host, and day in D1; they do not contain a viewer ID, IP address, or full stream
URL. Aggregates older than 90 days are pruned when new reports arrive, and the
admin **Reliability** tab summarizes the last 30 days.

Apply the additional migration to the same D1 database bound as `DB`:

```powershell
$env:D1_DATABASE_NAME = "db1"
npm run d1:migrate:reliability
```

Deploy the Pages app after the migration. The player uses shorter manifest
timeouts and one quick retry during startup, then a separate longer retry
policy once playback begins. The catalog currently has no explicit
alternative-stream relationships, so playback does not guess replacements
based on similar channel names.

## Admin access

The `/admin` route and all channel, category, and program write mutations are
restricted to the verified OIDC email configured in Convex. Set the
`ADMIN_EMAIL` environment variable separately on each Convex deployment:

```sh
npx convex env set ADMIN_EMAIL 'your-verified-sign-in-email@example.com'
```

The server checks the signed-in identity's verified email; missing configuration
or an unverified/mismatched email denies access. The admin page is also guarded
in the browser, but the backend checks are authoritative and protect direct API
calls as well.
