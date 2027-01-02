
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "breaks": {
                  Row: {
                    "ends_on": string,"id": string,"kind": string,"starts_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_on": string,"id": string,"kind": string,"starts_on": string,"user_id": string
                  }
                  Update: {
                    "ends_on"?: string,"id"?: string,"kind"?: string,"starts_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"church_locks": {
                  Row: {
                    "ends_at": string,"started_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ends_at": string,"started_at"?: string,"user_id": string
                  }
                  Update: {
                    "ends_at"?: string,"started_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"color_days": {
                  Row: {
                    "created_at": string,"day": string,"grateful": string | null,"mood": string,"note": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"grateful"?: string | null,"mood": string,"note": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"grateful"?: string | null,"mood"?: string,"note"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"day_notes": {
                  Row: {
                    "body": string,"day": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"day": string,"user_id": string,"version": string
                  }
                  Update: {
                    "body"?: string,"day"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"focus_timers": {
                  Row: {
                    "day": string,"ends_at": string | null,"habit_id": string,"target_minutes": number,"time_left": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"ends_at"?: string | null,"habit_id": string,"target_minutes": number,"time_left"?: string | null,"user_id": string
                  }
                  Update: {
                    "day"?: string,"ends_at"?: string | null,"habit_id"?: string,"target_minutes"?: number,"time_left"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "focus_timers_habit_id_day_fkey"
      columns: ["habit_id","day"]
isOneToOne: false
      referencedRelation: "habit_days"
      referencedColumns: ["habit_id","day"]
    }
                  ]
                },"gate_app_habits": {
                  Row: {
                    "app": string,"habit_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app": string,"habit_id": string,"user_id": string
                  }
                  Update: {
                    "app"?: string,"habit_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gate_app_habits_habit_id_fkey"
      columns: ["habit_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gate_app_habits_user_id_app_fkey"
      columns: ["user_id","app"]
isOneToOne: false
      referencedRelation: "gate_apps"
      referencedColumns: ["user_id","app"]
    }
                  ]
                },"gate_apps": {
                  Row: {
                    "app": string,"mode": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app": string,"mode": string,"user_id": string
                  }
                  Update: {
                    "app"?: string,"mode"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"gate_devices": {
                  Row: {
                    "created_at": string,"id": string,"last_used_at": string | null,"name": string,"token_hash": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"name": string,"token_hash": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"name"?: string,"token_hash"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"gate_passes": {
                  Row: {
                    "app": string,"code_hash": string,"created_at": string,"open_until": string | null,"pause_opened_at": string | null,"reminded_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app": string,"code_hash": string,"created_at"?: string,"open_until"?: string | null,"pause_opened_at"?: string | null,"reminded_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "app"?: string,"code_hash"?: string,"created_at"?: string,"open_until"?: string | null,"pause_opened_at"?: string | null,"reminded_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"gate_reasons": {
                  Row: {
                    "app": string | null,"code_hash": string,"created_at": string,"needs": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app"?: string | null,"code_hash": string,"created_at"?: string,"needs": string,"user_id": string
                  }
                  Update: {
                    "app"?: string | null,"code_hash"?: string,"created_at"?: string,"needs"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"german_checks": {
                  Row: {
                    "correct": number,"created_at": string,"day": string,"entry_id": string,"minutes": number,"mistakes": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "correct": number,"created_at"?: string,"day": string,"entry_id": string,"minutes": number,"mistakes": number,"user_id": string
                  }
                  Update: {
                    "correct"?: number,"created_at"?: string,"day"?: string,"entry_id"?: string,"minutes"?: number,"mistakes"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"habit_days": {
                  Row: {
                    "completed_at": string | null,"day": string,"duration_minutes": number,"habit_id": string,"name": string,"plant": string,"reflection": string | null,"required": boolean,"reward_minutes": number,"user_id": string,"verification": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"day": string,"duration_minutes": number,"habit_id": string,"name": string,"plant": string,"reflection"?: string | null,"required": boolean,"reward_minutes": number,"user_id": string,"verification": string
                  }
                  Update: {
                    "completed_at"?: string | null,"day"?: string,"duration_minutes"?: number,"habit_id"?: string,"name"?: string,"plant"?: string,"reflection"?: string | null,"required"?: boolean,"reward_minutes"?: number,"user_id"?: string,"verification"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "habit_days_habit_id_fkey"
      columns: ["habit_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["id"]
    }
                  ]
                },"habits": {
                  Row: {
                    "category": string,"created_at": string,"description": string,"duration_minutes": number,"ends_on": string | null,"hold_apps": (string)[],"hold_from": string | null,"hold_habits": (string)[],"hold_minutes": boolean,"hold_on_breaks": boolean,"id": string,"name": string,"plant": string,"repeat_day": number | null,"repeat_every": number | null,"repeat_month": number | null,"repeat_week": number | null,"repeats": string,"required": boolean,"reward_minutes": number,"starts_on": string | null,"status": string,"updated_at": string,"user_id": string,"verification": string,"weekdays": (number)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"description"?: string,"duration_minutes": number,"ends_on"?: string | null,"hold_apps"?: (string)[],"hold_from"?: string | null,"hold_habits"?: (string)[],"hold_minutes"?: boolean,"hold_on_breaks"?: boolean,"id"?: string,"name": string,"plant": string,"repeat_day"?: number | null,"repeat_every"?: number | null,"repeat_month"?: number | null,"repeat_week"?: number | null,"repeats"?: string,"required": boolean,"reward_minutes": number,"starts_on"?: string | null,"status"?: string,"updated_at"?: string,"user_id": string,"verification": string,"weekdays": (number)[]
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"description"?: string,"duration_minutes"?: number,"ends_on"?: string | null,"hold_apps"?: (string)[],"hold_from"?: string | null,"hold_habits"?: (string)[],"hold_minutes"?: boolean,"hold_on_breaks"?: boolean,"id"?: string,"name"?: string,"plant"?: string,"repeat_day"?: number | null,"repeat_every"?: number | null,"repeat_month"?: number | null,"repeat_week"?: number | null,"repeats"?: string,"required"?: boolean,"reward_minutes"?: number,"starts_on"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"verification"?: string,"weekdays"?: (number)[]
                  }
                  Relationships: [
                    
                  ]
                },"journal_entries": {
                  Row: {
                    "body": string,"created_at": string,"day": string,"id": string,"prompt": string,"updated_at": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"day": string,"id": string,"prompt"?: string,"updated_at"?: string,"user_id": string,"version": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"day"?: string,"id"?: string,"prompt"?: string,"updated_at"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"journal_keys": {
                  Row: {
                    "key_hash": string,"open_session": string | null,"open_until": string | null,"user_id": string,"wait_until": string | null,"wrong_tries": number
                  }
                  ComputedFields: never
                  Insert: {
                    "key_hash": string,"open_session"?: string | null,"open_until"?: string | null,"user_id": string,"wait_until"?: string | null,"wrong_tries"?: number
                  }
                  Update: {
                    "key_hash"?: string,"open_session"?: string | null,"open_until"?: string | null,"user_id"?: string,"wait_until"?: string | null,"wrong_tries"?: number
                  }
                  Relationships: [
                    
                  ]
                },"kept_days": {
                  Row: {
                    "category": string,"day": string,"done": boolean,"habit_id": string,"name": string,"plant": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"day": string,"done": boolean,"habit_id": string,"name": string,"plant": string,"user_id": string
                  }
                  Update: {
                    "category"?: string,"day"?: string,"done"?: boolean,"habit_id"?: string,"name"?: string,"plant"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"mercy_ends": {
                  Row: {
                    "app": string,"confirmed_at": string | null,"ends_at": string,"opened_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "app": string,"confirmed_at"?: string | null,"ends_at": string,"opened_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "app"?: string,"confirmed_at"?: string | null,"ends_at"?: string,"opened_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"priorities": {
                  Row: {
                    "created_at": string,"day": string,"done_at": string | null,"id": string,"user_id": string,"words": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"done_at"?: string | null,"id": string,"user_id": string,"words": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"done_at"?: string | null,"id"?: string,"user_id"?: string,"words"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "color_from": string | null,"created_at": string,"daily_limit_minutes": number,"days_filled_through": string | null,"default_gate_mode": string,"display_name": string,"rollover_cap_minutes": number,"show_verse": boolean,"timezone": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color_from"?: string | null,"created_at"?: string,"daily_limit_minutes"?: number,"days_filled_through"?: string | null,"default_gate_mode"?: string,"display_name"?: string,"rollover_cap_minutes"?: number,"show_verse"?: boolean,"timezone"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "color_from"?: string | null,"created_at"?: string,"daily_limit_minutes"?: number,"days_filled_through"?: string | null,"default_gate_mode"?: string,"display_name"?: string,"rollover_cap_minutes"?: number,"show_verse"?: boolean,"timezone"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_devices": {
                  Row: {
                    "created_at": string,"endpoint": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"endpoint": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"endpoint"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"wallet_entries": {
                  Row: {
                    "created_at": string,"day": string,"habit_id": string | null,"id": number,"kind": string,"label": string,"minutes": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day": string,"habit_id"?: string | null,"id"?: never,"kind": string,"label"?: string,"minutes": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"day"?: string,"habit_id"?: string | null,"id"?: never,"kind"?: string,"label"?: string,"minutes"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "wallet_entries_habit_id_fkey"
      columns: ["habit_id"]
isOneToOne: false
      referencedRelation: "habits"
      referencedColumns: ["id"]
    }
                  ]
                },"wallet_sessions": {
                  Row: {
                    "apps": (string)[],"day": string,"ends_at": string,"id": string,"kind": string,"notified_at": string | null,"pause_opened_at": string | null,"planned_minutes": number,"purpose": string,"reminded_at": string | null,"started_at": string,"used_minutes": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "apps"?: (string)[],"day": string,"ends_at": string,"id": string,"kind": string,"notified_at"?: string | null,"pause_opened_at"?: string | null,"planned_minutes": number,"purpose"?: string,"reminded_at"?: string | null,"started_at"?: string,"used_minutes": number,"user_id": string
                  }
                  Update: {
                    "apps"?: (string)[],"day"?: string,"ends_at"?: string,"id"?: string,"kind"?: string,"notified_at"?: string | null,"pause_opened_at"?: string | null,"planned_minutes"?: number,"purpose"?: string,"reminded_at"?: string | null,"started_at"?: string,"used_minutes"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"week_habits": {
                  Row: {
                    "category": string,"done": number,"habit_id": string,"minutes": number,"name": string,"planned": number,"plant": string,"user_id": string,"week": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"done": number,"habit_id": string,"minutes": number,"name": string,"planned": number,"plant": string,"user_id": string,"week": string
                  }
                  Update: {
                    "category"?: string,"done"?: number,"habit_id"?: string,"minutes"?: number,"name"?: string,"planned"?: number,"plant"?: string,"user_id"?: string,"week"?: string
                  }
                  Relationships: [
                    
                  ]
                },"weeks": {
                  Row: {
                    "days": number,"minutes_earned": number,"minutes_spent": number,"user_id": string,"week": string
                  }
                  ComputedFields: never
                  Insert: {
                    "days": number,"minutes_earned": number,"minutes_spent": number,"user_id": string,"week": string
                  }
                  Update: {
                    "days"?: number,"minutes_earned"?: number,"minutes_spent"?: number,"user_id"?: string,"week"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "add_priority":
{ Args: { "p_day": string,"p_id": string,"p_words": string }; Returns: undefined
                           },
"bloom_year":
{ Args: { "p_year": number }; Returns: {
              "day": string,"habits": Json
            }[]
                           },
"check_priority":
{ Args: { "p_done": boolean,"p_id": string }; Returns: undefined
                           },
"church_now":
{ Args: Record<PropertyKey, never>; Returns: {
              "late": boolean,"undo_until": string,"until": string
            }[]
                           },
"claim_ended_sessions":
{ Args: Record<PropertyKey, never>; Returns: {
              "endpoint": string
            }[]
                           },
"close_journal":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"color_today":
{ Args: Record<PropertyKey, never>; Returns: {
              "due": string,"latest": string,"started": string
            }[]
                           },
"complete_habit":
{ Args: { "p_day": string,"p_id": string,"p_reflection"?: string }; Returns: undefined
                           },
"connect_device":
{ Args: { "p_name": string }; Returns: {
              "device_id": string,"token": string
            }[]
                           },
"count_priorities":
{ Args: Record<PropertyKey, never>; Returns: {
              "open": number,"total": number
            }[]
                           },
"current_session":
{ Args: Record<PropertyKey, never>; Returns: {
              "apps": (string)[],"id": string,"kind": string,"planned_minutes": number,"purpose": string,"seconds_left": number
            }[]
                           },
"current_timer":
{ Args: Record<PropertyKey, never>; Returns: {
              "day": string,"habit_id": string,"name": string,"running": boolean,"seconds_left": number,"target_minutes": number
            }[]
                           },
"day_totals":
{ Args: { "p_year": number }; Returns: {
              "day": string,"done": number,"planned": number
            }[]
                           },
"delete_entry":
{ Args: { "p_id": string }; Returns: undefined
                           },
"delete_habit":
{ Args: { "p_id": string }; Returns: undefined
                           },
"disconnect_device":
{ Args: { "p_id": string }; Returns: undefined
                           },
"end_break":
{ Args: { "p_id": string }; Returns: undefined
                           },
"end_session":
{ Args: { "p_id": string }; Returns: undefined
                           },
"ensure_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"gate_status":
{ Args: { "p_app": string,"p_token": string }; Returns: Json
                           },
"german_today":
{ Args: { "p_entry": string }; Returns: {
              "earned": number,"entries_left": number,"minutes_left": number,"today": string
            }[]
                           },
"habit_story":
{ Args: { "p_habit": string }; Returns: {
              "done": number,"first_day": string,"name": string,"planned": number,"plant": string,"total": number,"week": string
            }[]
                           },
"holds_now":
{ Args: Record<PropertyKey, never>; Returns: {
              "apps": (string)[],"habit_id": string,"habits": (string)[],"minutes": boolean,"name": string
            }[]
                           },
"journal_is_open":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"journal_lock":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"letters":
{ Args: { "p_week"?: string }; Returns: {
              "can_change": boolean,"days": number,"habits": Json,"minutes_earned": number,"minutes_spent": number,"week": string
            }[]
                           },
"mercy_now":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"milestones":
{ Args: Record<PropertyKey, never>; Returns: {
              "kind": string,"next": number,"reached": Json,"total": number
            }[]
                           },
"month_totals":
{ Args: { "p_year": number }; Returns: {
              "earned": number,"month": number,"pages": number,"used": number
            }[]
                           },
"move_priorities":
{ Args: { "p_day": string,"p_ids": (string)[] }; Returns: undefined
                           },
"next_days":
{ Args: Record<PropertyKey, never>; Returns: {
              "day": string,"habit_id": string
            }[]
                           },
"open_anyway":
{ Args: { "p_code": string }; Returns: boolean
                           },
"open_habits":
{ Args: { "p_code": string }; Returns: {
              "name": string
            }[]
                           },
"open_journal":
{ Args: { "p_key": string }; Returns: string
                           },
"pause_timer":
{ Args: { "p_day": string,"p_id": string }; Returns: undefined
                           },
"pay_german":
{ Args: { "p_correct": number,"p_entry": string,"p_mistakes": number,"p_user": string }; Returns: number
                           },
"remove_journal_key":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"remove_priority":
{ Args: { "p_id": string }; Returns: undefined
                           },
"remove_push_device":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"resume_timer":
{ Args: { "p_day": string,"p_id": string }; Returns: undefined
                           },
"save_color":
{ Args: { "p_day": string,"p_grateful"?: string,"p_mood": string,"p_note": string }; Returns: undefined
                           },
"save_entry":
{ Args: { "p_body": string,"p_id": string,"p_is_new": boolean,"p_known": (string)[],"p_prompt": string,"p_version": string }; Returns: undefined
                           },
"save_gate_app":
{ Args: { "p_app": string,"p_habit_ids"?: (string)[],"p_mode": string }; Returns: undefined
                           },
"save_habit":
{ Args: { "p_category"?: string,"p_description"?: string,"p_duration_minutes": number,"p_ends_on"?: string,"p_hold_apps"?: (string)[],"p_hold_from"?: string,"p_hold_habits"?: (string)[],"p_hold_minutes"?: boolean,"p_hold_on_breaks"?: boolean,"p_id": string,"p_is_new"?: boolean,"p_name": string,"p_plant": string,"p_repeat_day"?: number,"p_repeat_every"?: number,"p_repeat_month"?: number,"p_repeat_week"?: number,"p_repeats"?: string,"p_required": boolean,"p_reward_minutes": number,"p_starts_on"?: string,"p_verification": string,"p_weekdays": (number)[] }; Returns: string
                           },
"save_limits":
{ Args: { "p_daily_limit"?: number,"p_rollover_cap"?: number }; Returns: undefined
                           },
"save_note":
{ Args: { "p_body": string,"p_day": string,"p_known": (string)[],"p_version": string }; Returns: undefined
                           },
"save_push_device":
{ Args: { "p_endpoint": string }; Returns: undefined
                           },
"set_habit_status":
{ Args: { "p_id": string,"p_status": string }; Returns: undefined
                           },
"set_journal_key":
{ Args: { "p_key": string }; Returns: undefined
                           },
"start_church":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"start_color":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"start_session":
{ Args: { "p_apps"?: (string)[],"p_id": string,"p_kind": string,"p_minutes": number,"p_purpose"?: string }; Returns: undefined
                           },
"start_timer":
{ Args: { "p_day": string,"p_id": string }; Returns: undefined
                           },
"stop_color":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"stop_timer":
{ Args: { "p_day": string,"p_id": string }; Returns: undefined
                           },
"take_break":
{ Args: { "p_ends_on": string,"p_id": string,"p_kind": string,"p_starts_on": string }; Returns: undefined
                           },
"undo_church":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"undo_completion":
{ Args: { "p_day": string,"p_id": string }; Returns: undefined
                           },
"used_by_day":
{ Args: Record<PropertyKey, never>; Returns: {
              "day": string,"minutes": number
            }[]
                           },
"wallet_today":
{ Args: Record<PropertyKey, never>; Returns: {
              "balance": number,"daily_limit": number,"held": number,"held_by": string,"required_left": number,"rollover_cap": number,"spent_today": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
