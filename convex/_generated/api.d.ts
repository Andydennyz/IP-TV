/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as categories from "../categories.js";
import type * as channels from "../channels.js";
import type * as lib_admin from "../lib/admin.js";
import type * as lib_channel_logo from "../lib/channel_logo.js";
import type * as lib_program_rules from "../lib/program_rules.js";
import type * as programAdmin from "../programAdmin.js";
import type * as programs from "../programs.js";
import type * as search from "../search.js";
import type * as sync from "../sync.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  categories: typeof categories;
  channels: typeof channels;
  "lib/admin": typeof lib_admin;
  "lib/channel_logo": typeof lib_channel_logo;
  "lib/program_rules": typeof lib_program_rules;
  programAdmin: typeof programAdmin;
  programs: typeof programs;
  search: typeof search;
  sync: typeof sync;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
