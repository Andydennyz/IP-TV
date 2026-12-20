\<div align="center">

# 📺 IP-TV

### YOUR WORLD. YOUR CHANNELS. ONE SCREEN.

A modern, cross-platform IPTV streaming application built with React, TypeScript, HLS.js, Convex, Cloudflare and Capacitor.

**Stream. Discover. Organize. Watch.**

\<br/>





\


\<br/>

[🚀 Features](#-features) · [🏗️ Architecture](#️-system-architecture) · [⚙️ Installation](#-installation) · [📱 Android](#-android-application)

\<br/>

---

### PROJECT OVERVIEW

|         Platform         |         Technology         |
| :----------------------: | :------------------------: |
|    🌐 Web Application    |     React + TypeScript     |
|  📱 Android Application  |          Capacitor         |
|    🎬 Streaming Engine   |           HLS.js           |
| 🗄️ Primary Data Backend |           Convex           |
|    ⚡ Channel Catalogue   |        Cloudflare D1       |
|   🌍 API Infrastructure  | Cloudflare Pages Functions |
|     🔐 Authentication    |    OIDC / Hercules Auth    |

---

\</div>

# 🎬 About the Project

IP-TV is a modern internet television platform designed to bring live television streaming into a unified, intelligent and customizable viewing experience.

Rather than functioning as a simple playlist player, the application combines channel discovery, streaming, user personalization, administration and playback reliability monitoring into one integrated ecosystem.

The platform is designed around a modular architecture that supports web browsers and native Android deployment.

### The vision

- 🌍 Discover television channels from different countries and regions.
- 📡 Stream live television through HLS-compatible sources.
- 🎛️ Organize channels into categories.
- ❤️ Personalize the viewing experience.
- 📱 Access television through mobile devices.
- 🛠️ Manage channels and programming through an administrative dashboard.
- 📊 Monitor streaming performance and reliability.

---

# ✨ Features

\<table>
\<tr>
\<td width="50%" valign="top">

### 📡 Live Television

- M3U playlist ingestion.
- Channel catalogue management.
- Channel categorization.
- Channel numbering.
- Channel logos and metadata.
- Direct stream playback.

\</td>
\<td width="50%" valign="top">

### 🎬 Advanced Video Player

- HLS.js integration.
- Adaptive streaming quality.
- Manual quality selection.
- Playback state management.
- Buffering detection.
- Automatic recovery mechanisms.
- Live-edge synchronization.

\</td>
\</tr>

\<tr>
\<td width="50%" valign="top">

### ❤️ Personalization

- User authentication.
- Favorite channels.
- Recently watched channels.
- Last-channel preferences.
- Personalized viewing experience.

\</td>
\<td width="50%" valign="top">

### 🔎 Discovery & Navigation

- Global channel search.
- Channel information panels.
- Category-based browsing.
- Channel history.
- Electronic Program Guide interface.
- Keyboard shortcuts.

\</td>
\</tr>

\<tr>
\<td width="50%" valign="top">

### 🛠️ Administration

- Channel creation and editing.
- M3U playlist importing.
- Category management.
- Channel logo uploads.
- Program management.
- Administrative access restrictions.

\</td>
\<td width="50%" valign="top">

### 📊 Playback Intelligence

- Playback success monitoring.
- Manifest response measurements.
- First-frame timing.
- Buffering statistics.
- HTTP error tracking.
- Provider-level reliability reports.
- Historical reliability aggregation.

\</td>
\</tr>
\</table>

---

# 🏗️ System Architecture

The application follows a modular, service-oriented architecture.

The frontend communicates with multiple backend services depending on the operation being performed.

## 1. High-Level Architecture

```mermaid
flowchart TB

    USER["👤 USER"]

    subgraph CLIENT["CLIENT APPLICATIONS"]
        WEB["🌐 Web Browser"]
        ANDROID["📱 Android App"]
    end

    subgraph FRONTEND["FRONTEND LAYER"]
        REACT["React 19"]
        ROUTER["React Router"]
        PLAYER["HLS.js Player"]
        STATE["Application State"]
    end

    subgraph BACKEND["BACKEND SERVICES"]
        CONVEX["Convex Backend"]
        PAGES["Cloudflare Pages Functions"]
        AUTH["OIDC Authentication"]
    end

    subgraph DATABASE["DATA LAYER"]
        CDB[("Convex Database")]
        D1[("Cloudflare D1")]
        STORAGE["Convex File Storage"]
    end

    STREAMS["📡 External HLS Streams"]

    USER --> CLIENT
    WEB --> REACT
    ANDROID --> REACT

    REACT --> ROUTER
    ROUTER --> PLAYER
    ROUTER --> STATE

    STATE --> CONVEX
    STATE --> PAGES
    REACT --> AUTH

    CONVEX --> CDB
    CONVEX --> STORAGE

    PAGES --> D1

    PLAYER --> STREAMS
```

### Architectural responsibilities

| Component                  | Responsibility                                                          |
| -------------------------- | ----------------------------------------------------------------------- |
| React                      | Application interface and component rendering                           |
| React Router               | Navigation and application routing                                      |
| HLS.js                     | Video streaming and playback management                                 |
| Convex                     | Authentication-related data, user information and application mutations |
| Cloudflare Pages Functions | Server-side API endpoints                                               |
| Cloudflare D1              | Production channel catalogue and playback metrics                       |
| Convex Storage             | Uploaded channel logo assets                                            |
| Capacitor                  | Native Android application integration                                  |

---

## 2. Data Flow Architecture

The application uses different data pathways for channel discovery, user operations and video playback.

```mermaid
flowchart LR

    APP["IP-TV Frontend"]

    APP -->|"Load channel catalogue"| API["/api/channels"]

    API --> CF["Cloudflare Pages Function"]

    CF --> D1[("Cloudflare D1")]

    APP -->|"Favorites / History"| CV["Convex Functions"]

    CV --> CDB[("Convex Database")]

    APP -->|"Authenticate"| OIDC["OIDC Provider"]

    APP -->|"Playback request"| HLS["HLS.js Engine"]

    HLS --> STREAM["External HLS Stream"]

    HLS -->|"Playback metrics"| METRICS["/api/playback-metrics"]

    METRICS --> CF2["Cloudflare Pages Function"]

    CF2 --> D1
```

### Data responsibilities

**Cloudflare D1**

Responsible for:

- Production channel catalogue.
- Active catalogue identification.
- Playback reliability aggregation.

**Convex**

Responsible for:

- User records.
- Authentication-related identity data.
- Favorites.
- Viewing history.
- User preferences.
- Categories.
- Programs.
- Administrative operations.

This separation allows the application to retrieve its production channel catalogue independently of its user-specific application data.

---

# 🎬 Video Streaming Architecture

The streaming engine is built around HLS.js and the native HTML5 video element.

It supports adaptive streaming, quality selection, buffering detection and layered recovery.

## Playback lifecycle

```mermaid
flowchart TD

    A["Select Channel"] --> B["Load Stream URL"]

    B --> C["Initialize HLS.js"]

    C --> D["Load Manifest"]

    D --> E{"Manifest Available?"}

    E -->|Yes| F["Load Media Segments"]

    E -->|No| G["Startup Retry"]

    G --> D

    F --> H["Initialize Playback"]

    H --> I["First Frame Rendered"]

    I --> J["Monitor Playback"]

    J --> K{"Playback State"}

    K -->|Playing| J

    K -->|Buffering| L["Recovery Mechanism"]

    K -->|Network Error| M["Retry with Backoff"]

    K -->|Media Error| N["Media Recovery"]

    L --> J
    M --> J
    N --> J
```

### Streaming capabilities

| Capability         | Implementation              |
| ------------------ | --------------------------- |
| HLS playback       | HLS.js                      |
| Video rendering    | HTML5 Video                 |
| Adaptive quality   | HLS level selection         |
| Default quality    | 720p preference             |
| Manual quality     | Quality selection menu      |
| Startup retries    | One quick retry             |
| Playback retries   | Up to six retries           |
| Retry strategy     | Exponential backoff         |
| Buffer monitoring  | Playback watchdog           |
| Recovery           | Live-edge resynchronization |
| Quality adaptation | Automatic quality step-down |

The player also records performance measurements during playback sessions.

These measurements are sent to the playback metrics API in production.

---

# 📊 Playback Reliability Intelligence

One of the important architectural components is the playback reliability monitoring system.

Instead of relying entirely on manual testing, the application collects playback performance measurements when viewers select channels.

### Metrics collected

| Metric            | Description                                        |
| ----------------- | -------------------------------------------------- |
| Manifest Response | Time taken to receive the HLS manifest             |
| First Frame       | Time until the first playable frame                |
| Segment Loading   | Total media segment loading time                   |
| Buffering Count   | Number of buffering events                         |
| HTTP Errors       | Number of HTTP-related playback errors             |
| Success Rate      | Successful playback attempts versus total attempts |

### Reliability pipeline

```mermaid
flowchart LR

    PLAYER["HLS.js Player"]

    PLAYER --> COLLECT["Collect Playback Metrics"]

    COLLECT --> API["Playback Metrics API"]

    API --> VALIDATE["Validate Report"]

    VALIDATE --> AGGREGATE["Aggregate by Channel / Host / Day"]

    AGGREGATE --> DB[("Cloudflare D1")]

    DB --> REPORT["Reliability Dashboard"]
```

Reliability data is aggregated rather than storing individual viewer identities or full stream URLs.

The system retains historical aggregates for up to 90 days, with the administration dashboard presenting the latest 30-day reporting window.

---

# 🛠️ Administration Architecture

The application includes a dedicated administrative interface.

```mermaid
flowchart TB

    ADMIN["Administrator"]

    ADMIN --> GUARD["Admin Route Protection"]

    GUARD --> AUTH["Verified OIDC Identity"]

    AUTH --> CHECK["Convex Admin Authorization"]

    CHECK --> DASH["Admin Dashboard"]

    DASH --> CHANNELS["Channel Manager"]
    DASH --> CATEGORIES["Category Manager"]
    DASH --> PROGRAMS["Program Manager"]
    DASH --> RELIABILITY["Reliability Manager"]

    CHANNELS --> IMPORT["M3U Importer"]
    CHANNELS --> LOGOS["Logo Upload"]

    IMPORT --> CONVEX["Convex Backend"]
    LOGOS --> STORAGE["Convex Storage"]

    CATEGORIES --> CONVEX
    PROGRAMS --> CONVEX
```

### Administrative modules

| Module            | Functionality                              |
| ----------------- | ------------------------------------------ |
| Channels          | Create, edit, delete and organize channels |
| Categories        | Manage channel categories                  |
| Playlist Importer | Import external M3U playlists              |
| Logo Manager      | Upload and manage channel logos            |
| Programs          | Manage electronic program information      |
| Reliability       | Review playback performance reports        |

### Security

Administrative access is protected through backend authorization.

The application verifies the authenticated user's email against the configured `ADMIN_EMAIL` environment variable.

Browser-side route protection improves the user experience, while backend authorization provides the actual security boundary.

---

# 🗄️ Database Architecture

The application uses two database systems with different responsibilities.

## Convex Database

```mermaid
erDiagram

    USERS ||--o{ USER_FAVORITES : has
    USERS ||--o{ USER_HISTORY : creates
    USERS ||--o| USER_PREFERENCES : configures

    CATEGORIES ||--o{ CHANNELS : contains

    CHANNELS ||--o{ PROGRAMS : broadcasts

    USERS {
        string tokenIdentifier
        string name
        string email
    }

    CATEGORIES {
        string name
        string icon
        number order
    }

    CHANNELS {
        string name
        string streamUrl
        string description
        number number
        boolean isLive
    }

    USER_FAVORITES {
        string userId
        string channelId
    }

    USER_HISTORY {
        string userId
        string channelId
        string watchedAt
    }

    USER_PREFERENCES {
        string userId
        string lastChannelId
    }

    PROGRAMS {
        string channelId
        string title
        string startTime
        string endTime
        string genre
    }
```

## Cloudflare D1

The production channel catalogue uses a separate D1 database.

Its primary structures include:

- `channels`
- `catalog_metadata`

The playback reliability migration introduces:

- `playback_reliability_daily`

The active catalogue identifier allows the application to identify which imported channel catalogue should be served.

---

# 🌐 Channel Catalogue Pipeline

The application supports importing M3U playlists and transferring the resulting catalogue into Cloudflare D1.

```mermaid
flowchart TD

    SOURCE["External M3U Playlist"]

    SOURCE --> IMPORT["M3U Parser"]

    IMPORT --> CONVEX["Convex Channel Management"]

    CONVEX --> EXPORT["Download Catalogue Snapshot"]

    EXPORT --> JSON["JSON Catalogue"]

    JSON --> SCRIPT["D1 Import Script"]

    SCRIPT --> D1[("Cloudflare D1")]

    D1 --> API["/api/channels"]

    API --> FRONTEND["React Application"]

    FRONTEND --> CHANNELS["Channel Catalogue"]
```

### Catalogue import capabilities

- Import external M3U playlists.
- Parse channel metadata.
- Associate channels with categories.
- Preserve existing channel identifiers.
- Detect duplicate stream URLs during Convex imports.
- Export catalogue snapshots.
- Import snapshots into D1.
- Maintain an active catalogue reference.

---

# 📱 Android Application Architecture

The Android application is built using Capacitor.

Rather than maintaining an entirely separate Android frontend, the application reuses the React web application inside a native Android WebView.

```mermaid
flowchart TB

    ANDROID["Android Device"]

    ANDROID --> CAP["Capacitor 8"]

    CAP --> WEBVIEW["Android WebView"]

    WEBVIEW --> REACT["React Application"]

    REACT --> PLAYER["HLS.js / HTML5 Video"]

    REACT --> CONVEX["Convex Backend"]

    REACT --> API["Cloudflare Pages APIs"]

    API --> D1[("Cloudflare D1")]

    CAP --> NATIVE["Native Android Integration"]
```

### Android capabilities

- Native Android application packaging.
- Shared React application codebase.
- Capacitor integration.
- Android application identity.
- Native authentication deep-link callback.
- Dedicated Android API configuration.

**Application ID:** `com.mediadocktv.iptv`

**Application Name:** `Media-Dock TV`

---

# 💻 Technology Stack

The project uses a modern JavaScript and TypeScript ecosystem.

\<table> \<tr> \<th>Layer\</th> \<th>Technology\</th> \<th>Purpose\</th> \</tr> \<tr> \<td>Frontend\</td> \<td>React 19\</td> \<td>UI architecture\</td> \</tr> \<tr> \<td>Language\</td> \<td>TypeScript 5.9\</td> \<td>Type safety\</td> \</tr> \<tr> \<td>Build Tool\</td> \<td>Vite 7\</td> \<td>Development and production builds\</td> \</tr> \<tr> \<td>Routing\</td> \<td>React Router 7\</td> \<td>Application navigation\</td> \</tr> \<tr> \<td>Streaming\</td> \<td>HLS.js\</td> \<td>HLS playback\</td> \</tr> \<tr> \<td>Backend\</td> \<td>Convex\</td> \<td>Application backend\</td> \</tr> \<tr> \<td>Database\</td> \<td>Cloudflare D1\</td> \<td>Production channel catalogue and reliability data\</td> \</tr> \<tr> \<td>API\</td> \<td>Cloudflare Pages Functions\</td> \<td>Server-side API endpoints\</td> \</tr> \<tr> \<td>Authentication\</td> \<td>OIDC / Hercules Auth\</td> \<td>User authentication\</td> \</tr> \<tr> \<td>Mobile\</td> \<td>Capacitor 8\</td> \<td>Android application\</td> \</tr> \<tr> \<td>Styling\</td> \<td>Tailwind CSS 4\</td> \<td>UI styling\</td> \</tr> \<tr> \<td>Components\</td> \<td>Radix UI\</td> \<td>Accessible UI primitives\</td> \</tr> \<tr> \<td>Icons\</td> \<td>Lucide React\</td> \<td>Icon system\</td> \</tr> \<tr> \<td>Animation\</td> \<td>Moti\</table>

---

# 📁 Project Structure

```text
IP-TV/
│
├── android/                    # Native Android project
│
├── convex/                     # Convex backend
│   ├── _generated/
│   ├── lib/
│   ├── schema.ts               # Database schema
│   ├── auth.config.ts          # Authentication configuration
│   ├── channels.ts             # Channel operations
│   ├── categories.ts           # Category operations
│   ├── programs.ts             # Program operations
│   ├── programAdmin.ts         # Program administration
│   ├── users.ts                # User operations
│   ├── search.ts               # Search functionality
│   └── sync.ts                 # Data synchronization
│
├── functions/                  # Cloudflare Pages Functions
│   ├── _shared/
│   │   └── cors.ts
│   │
│   └── api/
│       ├── channels.ts         # Channel catalogue API
│       ├── channels.test.ts
│       ├── playback-metrics.ts # Playback metrics API
│       └── playback-metrics.test.ts
│
├── migrations/                 # Cloudflare D1 migrations
│   ├── 0001_create_channel_catalog.sql
│   └── 0002_create_playback_reliability.sql
│
├── scripts/
│   ├── migrate-d1.mjs
│   └── import-d1-catalog.mjs
│
├── public/                     # Static assets
│
├── src/
│   ├── components/
│   │   ├── providers/          # Application providers
│   │   └── ui/                 # Reusable UI components
│   │
│   ├── hooks/                  # Shared React hooks
│   │
│   ├── lib/                    # Shared utilities
│   │
│   ├── pages/
│   │   ├── admin/              # Admin dashboard
│   │   ├── auth/               # Authentication callbacks
│   │   └── index/
│   │       ├── _components/    # Player and channel UI
│   │       ├── _hooks/         # HLS player logic
│   │       └── _lib/           # Catalogue and player utilities
│   │
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
│
├── capacitor.config.ts
├── vite.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

# ⚙️ Installation

## Prerequisites

Install the following:

- Node.js
- npm
- Git
- Cloudflare account
- Convex account
- Android Studio (for Android development)

## 1. Clone the repository

```bash
git clone https://github.com/Andydennyz/IP-TV.git

cd IP-TV
```

## 2. Install dependencies

```bash
npm install
```

## 3. Start the development server

```bash
npm run dev
```

## 4. Build for production

```bash
npm run build
```

## 5. Run tests

```bash
npx vitest run
```

## 6. Run linting

```bash
npm run lint
```

---

# ☁️ Cloudflare Infrastructure Setup

The production application uses Cloudflare Pages Functions and D1.

### D1 database configuration

Create a Cloudflare D1 database and configure a Pages binding named:

```text
DB
```

The binding must point to the intended database in both production and preview environments.

### Authenticate Wrangler

```bash
npx wrangler login
```

### Configure the database name

PowerShell:

```powershell
$env:D1_DATABASE_NAME = "your-database-name"
```

### Apply migrations

```bash
npm run d1:migrate
```

### Import the channel catalogue

After downloading a catalogue snapshot from the application's channel manager:

```bash
npm run d1:import -- ./iptv-channel-catalog.json
```

### Apply playback reliability migration

```bash
npm run d1:migrate:reliability
```

Deploy the updated application after configuring the infrastructure.

---

# 📱 Android Build

The Android application uses the same React frontend.

Build the frontend:

```bash
npm run build
```

Synchronize Capacitor:

```bash
npx cap sync android
```

Open Android Studio:

```bash
npx cap open android
```

Build and run the application through Android Studio.

After frontend changes, rebuild and synchronize the application before generating a new Android build.

---

# 🔐 Security Architecture

Security is implemented across the application and backend layers.

| Security Area         | Implementation                   |
| --------------------- | -------------------------------- |
| Authentication        | OIDC                             |
| Identity verification | Verified email                   |
| Admin authorization   | Convex backend checks            |
| API validation        | Server-side request validation   |
| Cross-origin access   | Capacitor-aware CORS             |
| Metrics privacy       | Aggregated reliability reporting |
| Database access       | Backend-managed operations       |

Administrative privileges are controlled through the `ADMIN_EMAIL` environment variable on the relevant Convex deployment.

Never commit authentication secrets, API credentials or private configuration files to source control.

---

# 🧪 Testing & Quality Assurance

The project includes automated tests for important application components.

Current test coverage includes:

- Channel catalogue parsing.
- Channel list rendering.
- Convex administration authorization.
- Channel import operations.
- Program administration.
- Search functionality.
- Native authentication callbacks.
- API URL resolution.
- Cloudflare channel API behavior.
- Playback metrics API validation.

Run all tests:

```bash
npx vitest run
```

---

# 🗺️ Development Roadmap

The project is designed to evolve into a comprehensive television streaming ecosystem.

| Feature                             | Status                |
| ----------------------------------- | --------------------- |
| React web application               | ✅ Implemented         |
| HLS video player                    | ✅ Implemented         |
| M3U playlist importing              | ✅ Implemented         |
| Channel categories                  | ✅ Implemented         |
| User favorites                      | ✅ Implemented         |
| Viewing history                     | ✅ Implemented         |
| Administration dashboard            | ✅ Implemented         |
| Playback reliability monitoring     | ✅ Implemented         |
| Cloudflare D1 catalogue             | ✅ Implemented         |
| Android application integration     | ✅ Implemented         |
| Advanced regional channel discovery | 🔄 Future development |
| Expanded electronic program guide   | 🔄 Future development |
| Multilingual audio intelligence     | 🔄 Future development |
| Smart TV application                | 🔄 Future development |
| Advanced streaming analytics        | 🔄 Future development |

---

# 🤝 Contributing

Contributions, suggestions, bug reports and feature requests are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your implementation.
5. Submit a pull request.

---

# ⚖️ Disclaimer

This project is a software platform for organizing and playing IPTV streams.

It does not guarantee the availability, legality or reliability of external streaming sources.

Users are responsible for ensuring that the playlists and streams they access are legally authorized for their use.

---

\<div align="center">

# 📺 IP-TV

### Built for a connected world.

**Developed by [Andy Dennis](https://github.com/Andydennyz)**

[GitHub Repository](https://github.com/Andydennyz/IP-TV)

\<br/>

*Stream without boundaries. Discover without limits.*

\</div>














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
