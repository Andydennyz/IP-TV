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

### Initial setup

1. Create a D1 database named `iptv-channels` in Cloudflare.
2. In the Pages project, add a D1 binding named `DB` pointing to that database.
   Configure the binding in both production and preview environments, then
   redeploy.
3. Authenticate Wrangler and apply the schema:

   ```sh
   npx wrangler login
   npm run d1:migrate
   ```

4. In the app's channel manager, import
   `https://iptv-org.github.io/iptv/index.category.m3u` into Convex. When the
   import completes, download the D1 catalog snapshot.
5. From the project root, copy the downloaded JSON file into the project
   directory and import it:

   ```sh
   npm run d1:import -- ./iptv-channel-catalog.json
   ```

The import uses a versioned catalog ID and only switches the active catalog
after all rows have been written. Re-import the M3U into Convex and repeat the
snapshot import whenever you want to refresh D1. The downloaded snapshot
contains public channel metadata and stream URLs; keep it out of source control.

For a database with a different name, set `D1_DATABASE_NAME` when running the
migration and import commands.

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
