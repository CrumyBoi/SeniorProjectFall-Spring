import { createClient } from '@supabase/supabase-js';

type Database = {
  public: {
    Tables: {
      stations: {
        Row: {
          station_id: string;
          station_name: string;
          latitude: number | null;
          longitude: number | null;
        };
        Insert: {
          station_id: string;
          station_name: string;
          latitude?: number | null;
          longitude?: number | null;
        };
        Update: {
          station_id?: string;
          station_name?: string;
          latitude?: number | null;
          longitude?: number | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export function getSupabaseClient() {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !publishableKey) {
    throw new Error('Supabase environment variables are not configured.');
  }

  return createClient<Database>(supabaseUrl, publishableKey);
}
