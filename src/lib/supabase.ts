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
      scan_events: {
        Row: {
          event_id: string;
          station_id: string;
          patient_token: string;
          server_timestamp: string;
          latitude: number | null;
          longitude: number | null;
          status: string | null;
          ticket_id: string | null;
          failure_reason: string | null;
        };
        Insert: {
          event_id?: string;
          station_id: string;
          patient_token: string;
          server_timestamp?: string;
          latitude?: number | null;
          longitude?: number | null;
          status?: string | null;
          ticket_id?: string | null;
          failure_reason?: string | null;
        };
        Update: {
          event_id?: string;
          station_id?: string;
          patient_token?: string;
          server_timestamp?: string;
          latitude?: number | null;
          longitude?: number | null;
          status?: string | null;
          ticket_id?: string | null;
          failure_reason?: string | null;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          ticket_id: string;
          ticket_code: string;
          status: string | null;
          issued_at: string | null;
          expires_at: string | null;
          redeemed_at: string | null;
          created_at: string | null;
        };
        Insert: {
          ticket_id?: string;
          ticket_code: string;
          status?: string | null;
          issued_at?: string | null;
          expires_at?: string | null;
          redeemed_at?: string | null;
          created_at?: string | null;
        };
        Update: {
          ticket_id?: string;
          ticket_code?: string;
          status?: string | null;
          issued_at?: string | null;
          expires_at?: string | null;
          redeemed_at?: string | null;
          created_at?: string | null;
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
