/** The phone's `SyncRemote`: the shared Supabase remote from `@nfe/core`. */
import { supabaseSyncRemote, type SyncClient } from "@nfe/core";
import { supabase } from "../lib/supabase";

// The typed client is generic per table; the sync needs only rpc / from (see SyncClient).
export const supabaseRemote = supabaseSyncRemote(supabase as unknown as SyncClient);
