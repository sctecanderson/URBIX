// Recorte dos tipos gerados pelo Supabase (projeto urbix-dev): só o que o app pode acessar.
// Atualizar quando uma migração mudar tabelas ou funções.

type MediaType = 'video' | 'photo' | 'text';
type OccurrenceStatus = 'active' | 'verifying' | 'resolved' | 'stale';
type Verdict = 'still_there' | 'resolved';

type OccurrenceCard = {
  id: string;
  category_id: string;
  media_type: MediaType;
  media_path: string | null;
  thumbnail_path: string | null;
  description: string | null;
  address_label: string | null;
  lat: number;
  lng: number;
  distance_m: number;
  status: OccurrenceStatus;
  corroborated: boolean;
  still_there_count: number;
  resolved_count: number;
  comment_count: number;
  happened_at: string | null;
  published_at: string | null; // nulo só em rascunho do próprio autor
  author_username: string | null; // nulo em publicação anônima
  author_avatar_path: string | null;
  is_mine: boolean;
};

type ReadOnlyTable<Row> = { Row: Row; Insert: never; Update: never; Relationships: [] };

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.2' };
  public: {
    Tables: {
      categories: ReadOnlyTable<{ id: string; label: string; sort_order: number; stale_after: string }>;
      levels: ReadOnlyTable<{ level: number; min_xp: number; name: string }>;
      points_ledger: ReadOnlyTable<{
        id: number;
        user_id: string;
        kind: string;
        points: number;
        occurrence_id: string;
        created_at: string;
      }>;
      validations: ReadOnlyTable<{
        occurrence_id: string;
        user_id: string;
        verdict: Verdict;
        distance_m: number;
        updated_at: string;
      }>;
      profiles: {
        Row: { id: string; username: string; display_name: string | null; avatar_path: string | null };
        Insert: never;
        Update: { username?: string; display_name?: string | null; avatar_path?: string | null };
        Relationships: [];
      };
      saved_occurrences: {
        Row: { user_id: string; occurrence_id: string; created_at: string };
        Insert: { occurrence_id: string };
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      my_occurrences: { Args: Record<string, never>; Returns: OccurrenceCard[] };
      saved_list: { Args: Record<string, never>; Returns: OccurrenceCard[] };
      my_activity: {
        Args: Record<string, never>;
        Returns: {
          kind: string;
          occurrence_id: string;
          category_id: string;
          address_label: string | null;
          body: string | null;
          actor: string | null;
          status: OccurrenceStatus | null;
          created_at: string;
        }[];
      };
      my_media: { Args: Record<string, never>; Returns: string[] };
      delete_my_account: { Args: Record<string, never>; Returns: undefined };
      create_occurrence: {
        Args: {
          p_category: string;
          p_lat: number;
          p_lng: number;
          p_media_type?: MediaType;
          p_description?: string;
          p_anonymous?: boolean;
          p_happened_at?: string;
          p_address?: string;
        };
        Returns: string;
      };
      publish_occurrence: { Args: { p_id: string }; Returns: undefined };
      delete_occurrence: { Args: { p_id: string }; Returns: undefined };
      feed_nearby: {
        Args: {
          p_lat: number;
          p_lng: number;
          p_radius_m?: number;
          p_before?: string;
          p_before_id?: string;
          p_limit?: number;
        };
        Returns: OccurrenceCard[];
      };
      map_nearby: {
        Args: { p_lat: number; p_lng: number; p_radius_m?: number };
        Returns: OccurrenceCard[];
      };
      get_occurrence: { Args: { p_id: string }; Returns: OccurrenceCard[] };
      list_events: {
        Args: { p_id: string };
        Returns: { kind: string; status: OccurrenceStatus | null; created_at: string }[];
      };
      validate_occurrence: {
        Args: { p_id: string; p_verdict: Verdict; p_lat: number; p_lng: number; p_accuracy_m: number };
        Returns: OccurrenceStatus;
      };
      add_comment: { Args: { p_occurrence: string; p_body: string }; Returns: string };
      list_comments: {
        Args: { p_occurrence: string };
        Returns: {
          id: string;
          body: string;
          created_at: string;
          author_username: string | null;
          author_avatar_path: string | null;
          is_mine: boolean;
        }[];
      };
      report_content: {
        Args: { p_reason: string; p_occurrence?: string; p_comment?: string };
        Returns: undefined;
      };
      get_my_profile: {
        Args: Record<PropertyKey, never>;
        Returns: {
          username: string;
          display_name: string | null;
          avatar_path: string | null;
          xp: number;
          level: number;
          level_name: string;
          next_level_xp: number | null;
        }[];
      };
    };
    Enums: { media_type: MediaType; occurrence_status: OccurrenceStatus; verdict: Verdict };
    CompositeTypes: { [_ in never]: never };
  };
};
