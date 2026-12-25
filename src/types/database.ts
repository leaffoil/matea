export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      agents: {
        Row: {
          bio: string | null
          created_at: string
          email: string | null
          facebook_url: string | null
          full_name: string
          id: string
          is_active: boolean
          messenger_username: string | null
          phone: string | null
          photo_path: string | null
          prc_license_no: string | null
          slug: string
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          email?: string | null
          facebook_url?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          messenger_username?: string | null
          phone?: string | null
          photo_path?: string | null
          prc_license_no?: string | null
          slug: string
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          email?: string | null
          facebook_url?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          messenger_username?: string | null
          phone?: string | null
          photo_path?: string | null
          prc_license_no?: string | null
          slug?: string
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      inquiries: {
        Row: {
          agent_id: string
          created_at: string
          email: string | null
          id: string
          message: string
          name: string
          phone: string | null
          property_id: string | null
          status: Database["public"]["Enums"]["inquiry_status"]
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          created_at?: string
          email?: string | null
          id?: string
          message: string
          name: string
          phone?: string | null
          property_id?: string | null
          status?: Database["public"]["Enums"]["inquiry_status"]
        }
        Update: {
          agent_id?: string
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          name?: string
          phone?: string | null
          property_id?: string | null
          status?: Database["public"]["Enums"]["inquiry_status"]
        }
        Relationships: [
          {
            foreignKeyName: "inquiries_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agent_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "active_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
      properties: {
        Row: {
          agent_id: string
          amenities: string[]
          area_name: string | null
          barangay: string | null
          bathrooms: number | null
          bedrooms: number | null
          city: string | null
          created_at: string
          description: string | null
          floor_area_sqm: number | null
          furnishing: Database["public"]["Enums"]["furnishing_type"] | null
          id: string
          is_featured: boolean
          latitude: number | null
          listing_type: Database["public"]["Enums"]["listing_type"]
          longitude: number | null
          lot_area_sqm: number | null
          parking_slots: number | null
          price: number
          price_period: string | null
          property_condition: string | null
          property_type: Database["public"]["Enums"]["property_type"]
          province: string | null
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["property_status"]
          title: string
          updated_at: string
          youtube_video_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          amenities?: string[]
          area_name?: string | null
          barangay?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          created_at?: string
          description?: string | null
          floor_area_sqm?: number | null
          furnishing?: Database["public"]["Enums"]["furnishing_type"] | null
          id?: string
          is_featured?: boolean
          latitude?: number | null
          listing_type: Database["public"]["Enums"]["listing_type"]
          longitude?: number | null
          lot_area_sqm?: number | null
          parking_slots?: number | null
          price: number
          price_period?: string | null
          property_condition?: string | null
          property_type: Database["public"]["Enums"]["property_type"]
          province?: string | null
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["property_status"]
          title: string
          updated_at?: string
          youtube_video_id?: string | null
        }
        Update: {
          agent_id?: string
          amenities?: string[]
          area_name?: string | null
          barangay?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          created_at?: string
          description?: string | null
          floor_area_sqm?: number | null
          furnishing?: Database["public"]["Enums"]["furnishing_type"] | null
          id?: string
          is_featured?: boolean
          latitude?: number | null
          listing_type?: Database["public"]["Enums"]["listing_type"]
          longitude?: number | null
          lot_area_sqm?: number | null
          parking_slots?: number | null
          price?: number
          price_period?: string | null
          property_condition?: string | null
          property_type?: Database["public"]["Enums"]["property_type"]
          province?: string | null
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["property_status"]
          title?: string
          updated_at?: string
          youtube_video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agent_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      property_images: {
        Row: {
          alt_text: string | null
          created_at: string
          id: string
          is_cover: boolean
          property_id: string
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          id?: string
          is_cover?: boolean
          property_id: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          id?: string
          is_cover?: boolean
          property_id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "property_images_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "active_properties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "property_images_property_id_fkey"
            columns: ["property_id"]
            isOneToOne: false
            referencedRelation: "properties"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      active_properties: {
        Row: {
          agent_id: string | null
          amenities: string[] | null
          area_name: string | null
          barangay: string | null
          bathrooms: number | null
          bedrooms: number | null
          city: string | null
          cover_image_path: string | null
          description: string | null
          floor_area_sqm: number | null
          furnishing: Database["public"]["Enums"]["furnishing_type"] | null
          id: string | null
          is_featured: boolean | null
          listing_type: Database["public"]["Enums"]["listing_type"] | null
          lot_area_sqm: number | null
          parking_slots: number | null
          price: number | null
          price_period: string | null
          property_condition: string | null
          property_type: Database["public"]["Enums"]["property_type"] | null
          province: string | null
          published_at: string | null
          slug: string | null
          title: string | null
          youtube_video_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          amenities?: string[] | null
          area_name?: string | null
          barangay?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          cover_image_path?: never
          description?: string | null
          floor_area_sqm?: number | null
          furnishing?: Database["public"]["Enums"]["furnishing_type"] | null
          id?: string | null
          is_featured?: boolean | null
          listing_type?: Database["public"]["Enums"]["listing_type"] | null
          lot_area_sqm?: number | null
          parking_slots?: number | null
          price?: number | null
          price_period?: string | null
          property_condition?: string | null
          property_type?: Database["public"]["Enums"]["property_type"] | null
          province?: string | null
          published_at?: string | null
          slug?: string | null
          title?: string | null
          youtube_video_id?: string | null
        }
        Update: {
          agent_id?: string | null
          amenities?: string[] | null
          area_name?: string | null
          barangay?: string | null
          bathrooms?: number | null
          bedrooms?: number | null
          city?: string | null
          cover_image_path?: never
          description?: string | null
          floor_area_sqm?: number | null
          furnishing?: Database["public"]["Enums"]["furnishing_type"] | null
          id?: string | null
          is_featured?: boolean | null
          listing_type?: Database["public"]["Enums"]["listing_type"] | null
          lot_area_sqm?: number | null
          parking_slots?: number | null
          price?: number | null
          price_period?: string | null
          property_condition?: string | null
          property_type?: Database["public"]["Enums"]["property_type"] | null
          province?: string | null
          published_at?: string | null
          slug?: string | null
          title?: string | null
          youtube_video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "properties_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agent_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_contacts: {
        Row: {
          email: string | null
          facebook_url: string | null
          full_name: string | null
          id: string | null
          messenger_username: string | null
          phone: string | null
          photo_path: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          facebook_url?: string | null
          full_name?: string | null
          id?: string | null
          messenger_username?: string | null
          phone?: string | null
          photo_path?: string | null
          whatsapp?: string | null
        }
        Update: {
          email?: string | null
          facebook_url?: string | null
          full_name?: string | null
          id?: string | null
          messenger_username?: string | null
          phone?: string | null
          photo_path?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      current_agent_id: { Args: Record<PropertyKey, never>; Returns: string }
      reorder_property_images: {
        Args: { p_image_ids: string[]; p_property_id: string }
        Returns: undefined
      }
      submit_inquiry: {
        Args: {
          p_agent_id: string
          p_email: string
          p_message: string
          p_name: string
          p_phone: string
          p_property_id: string
        }
        Returns: string
      }
    }
    Enums: {
      furnishing_type: "unfurnished" | "semi_furnished" | "fully_furnished"
      inquiry_status: "new" | "contacted" | "closed"
      listing_type: "sale" | "rent"
      property_status:
        | "draft"
        | "active"
        | "reserved"
        | "sold"
        | "rented"
        | "archived"
      property_type:
        | "house_and_lot"
        | "condo"
        | "townhouse"
        | "lot"
        | "commercial"
        | "apartment"
        | "other"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      furnishing_type: ["unfurnished", "semi_furnished", "fully_furnished"],
      inquiry_status: ["new", "contacted", "closed"],
      listing_type: ["sale", "rent"],
      property_status: [
        "draft",
        "active",
        "reserved",
        "sold",
        "rented",
        "archived",
      ],
      property_type: [
        "house_and_lot",
        "condo",
        "townhouse",
        "lot",
        "commercial",
        "apartment",
        "other",
      ],
    },
  },
} as const
