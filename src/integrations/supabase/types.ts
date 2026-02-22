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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      active_routines: {
        Row: {
          course_id: string
          created_at: string
          id: string
          title: string
          updated_at: string
          url: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          url: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "active_routines_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      atc_bans: {
        Row: {
          ban_end: string
          ban_start: string
          course_id: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          reason: string
          user_id: string
        }
        Insert: {
          ban_end: string
          ban_start?: string
          course_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          reason?: string
          user_id: string
        }
        Update: {
          ban_end?: string
          ban_start?: string
          course_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atc_bans_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      atc_settings: {
        Row: {
          ban_duration_days: number
          course_id: string
          created_at: string
          id: string
          is_enabled: boolean
          min_weekly_submissions: number
          updated_at: string
        }
        Insert: {
          ban_duration_days?: number
          course_id: string
          created_at?: string
          id?: string
          is_enabled?: boolean
          min_weekly_submissions?: number
          updated_at?: string
        }
        Update: {
          ban_duration_days?: number
          course_id?: string
          created_at?: string
          id?: string
          is_enabled?: boolean
          min_weekly_submissions?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "atc_settings_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      atc_submissions: {
        Row: {
          course_id: string
          created_at: string
          id: string
          notes: string | null
          progress_percent: number
          submitted_at: string
          user_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          notes?: string | null
          progress_percent: number
          submitted_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          progress_percent?: number
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "atc_submissions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      bookmarked_questions: {
        Row: {
          created_at: string | null
          id: string
          question_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          question_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookmarked_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          code: string
          course_id: string | null
          created_at: string
          discount_amount: number | null
          discount_percent: number | null
          id: string
          is_active: boolean | null
          max_uses: number | null
          used_count: number | null
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          code: string
          course_id?: string | null
          created_at?: string
          discount_amount?: number | null
          discount_percent?: number | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          course_id?: string | null
          created_at?: string
          discount_amount?: number | null
          discount_percent?: number | null
          id?: string
          is_active?: boolean | null
          max_uses?: number | null
          used_count?: number | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coupons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_completions: {
        Row: {
          certificate_id: string
          completed_at: string | null
          course_id: string
          id: string
          user_id: string
        }
        Insert: {
          certificate_id: string
          completed_at?: string | null
          course_id: string
          id?: string
          user_id: string
        }
        Update: {
          certificate_id?: string
          completed_at?: string | null
          course_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_completions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_mentors: {
        Row: {
          course_id: string
          created_at: string
          id: string
          mentor_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          mentor_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          mentor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_mentors_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_mentors_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      course_question_bank_access: {
        Row: {
          course_id: string
          created_at: string
          id: string
          question_bank_type_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          question_bank_type_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          question_bank_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_question_bank_access_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_question_bank_access_question_bank_type_id_fkey"
            columns: ["question_bank_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
        ]
      }
      course_types: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      course_videos: {
        Row: {
          course_id: string
          created_at: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          is_all_units: boolean | null
          pdf_url: string | null
          subject_id: string | null
          title: string
          unit_id: string | null
          updated_at: string | null
          video_type: string
          youtube_url: string
        }
        Insert: {
          course_id: string
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          is_all_units?: boolean | null
          pdf_url?: string | null
          subject_id?: string | null
          title: string
          unit_id?: string | null
          updated_at?: string | null
          video_type?: string
          youtube_url: string
        }
        Update: {
          course_id?: string
          created_at?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          is_all_units?: boolean | null
          pdf_url?: string | null
          subject_id?: string | null
          title?: string
          unit_id?: string | null
          updated_at?: string | null
          video_type?: string
          youtube_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_videos_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_videos_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_videos_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          course_type_id: string | null
          created_at: string
          description: string | null
          discount_end_time: string | null
          discounted_price: number | null
          features: Json | null
          id: string
          is_active: boolean | null
          name: string
          price: number
          question_bank_access: boolean | null
          routine_pdf_url: string | null
          slug: string
          thumbnail_url: string | null
          updated_at: string
          youtube_video_url: string | null
        }
        Insert: {
          course_type_id?: string | null
          created_at?: string
          description?: string | null
          discount_end_time?: string | null
          discounted_price?: number | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          price?: number
          question_bank_access?: boolean | null
          routine_pdf_url?: string | null
          slug: string
          thumbnail_url?: string | null
          updated_at?: string
          youtube_video_url?: string | null
        }
        Update: {
          course_type_id?: string | null
          created_at?: string
          description?: string | null
          discount_end_time?: string | null
          discounted_price?: number | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number
          question_bank_access?: boolean | null
          routine_pdf_url?: string | null
          slug?: string
          thumbnail_url?: string | null
          updated_at?: string
          youtube_video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_course_type_id_fkey"
            columns: ["course_type_id"]
            isOneToOne: false
            referencedRelation: "course_types"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          course_id: string
          enrolled_at: string
          id: string
          payment_id: string | null
          user_id: string
        }
        Insert: {
          course_id: string
          enrolled_at?: string
          id?: string
          payment_id?: string | null
          user_id: string
        }
        Update: {
          course_id?: string
          enrolled_at?: string
          id?: string
          payment_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_attempts: {
        Row: {
          answers: Json | null
          correct_count: number | null
          created_at: string
          ended_at: string | null
          exam_id: string
          id: string
          is_excluded_from_leaderboard: boolean | null
          is_submitted: boolean | null
          score: number | null
          skipped_count: number | null
          started_at: string
          time_per_question: Json | null
          time_remaining_seconds: number | null
          user_id: string
          wrong_count: number | null
        }
        Insert: {
          answers?: Json | null
          correct_count?: number | null
          created_at?: string
          ended_at?: string | null
          exam_id: string
          id?: string
          is_excluded_from_leaderboard?: boolean | null
          is_submitted?: boolean | null
          score?: number | null
          skipped_count?: number | null
          started_at?: string
          time_per_question?: Json | null
          time_remaining_seconds?: number | null
          user_id: string
          wrong_count?: number | null
        }
        Update: {
          answers?: Json | null
          correct_count?: number | null
          created_at?: string
          ended_at?: string | null
          exam_id?: string
          id?: string
          is_excluded_from_leaderboard?: boolean | null
          is_submitted?: boolean | null
          score?: number | null
          skipped_count?: number | null
          started_at?: string
          time_per_question?: Json | null
          time_remaining_seconds?: number | null
          user_id?: string
          wrong_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_courses: {
        Row: {
          course_id: string
          created_at: string
          exam_id: string
          id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          exam_id: string
          id?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          exam_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_courses_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_questions: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          marks: number
          question_id: string
          question_order: number
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          marks?: number
          question_id: string
          question_order?: number
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          marks?: number
          question_id?: string
          question_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          duration_minutes: number
          end_time: string | null
          exam_format: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          id: string
          is_active: boolean | null
          merit_public: boolean | null
          name: string
          negative_marking: number | null
          pass_marks: number | null
          show_leaderboard: boolean | null
          slug: string
          start_time: string | null
          total_marks: number
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          end_time?: string | null
          exam_format?: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          id?: string
          is_active?: boolean | null
          merit_public?: boolean | null
          name: string
          negative_marking?: number | null
          pass_marks?: number | null
          show_leaderboard?: boolean | null
          slug: string
          start_time?: string | null
          total_marks?: number
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number
          end_time?: string | null
          exam_format?: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          id?: string
          is_active?: boolean | null
          merit_public?: boolean | null
          name?: string
          negative_marking?: number | null
          pass_marks?: number | null
          show_leaderboard?: boolean | null
          slug?: string
          start_time?: string | null
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      form_fields: {
        Row: {
          created_at: string | null
          display_order: number | null
          field_type: string
          form_id: string
          id: string
          is_required: boolean | null
          label: string
          options: Json | null
          placeholder: string | null
        }
        Insert: {
          created_at?: string | null
          display_order?: number | null
          field_type: string
          form_id: string
          id?: string
          is_required?: boolean | null
          label: string
          options?: Json | null
          placeholder?: string | null
        }
        Update: {
          created_at?: string | null
          display_order?: number | null
          field_type?: string
          form_id?: string
          id?: string
          is_required?: boolean | null
          label?: string
          options?: Json | null
          placeholder?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
      form_responses: {
        Row: {
          form_id: string
          id: string
          response_data: Json
          submitted_at: string | null
          user_id: string | null
        }
        Insert: {
          form_id: string
          id?: string
          response_data: Json
          submitted_at?: string | null
          user_id?: string | null
        }
        Update: {
          form_id?: string
          id?: string
          response_data?: Json
          submitted_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_responses_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
      forms: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          is_private: boolean | null
          slug: string
          title: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_private?: boolean | null
          slug: string
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_private?: boolean | null
          slug?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      mentors: {
        Row: {
          bio: string | null
          created_at: string
          designation: string | null
          id: string
          name: string
          photo_url: string | null
          updated_at: string
        }
        Insert: {
          bio?: string | null
          created_at?: string
          designation?: string | null
          id?: string
          name: string
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          designation?: string | null
          id?: string
          name?: string
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          recipients_count: number | null
          sent_at: string
          sent_by: string
          status: string | null
          title: string
          url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          recipients_count?: number | null
          sent_at?: string
          sent_by: string
          status?: string | null
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          recipients_count?: number | null
          sent_at?: string
          sent_by?: string
          status?: string | null
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      papers: {
        Row: {
          created_at: string
          id: string
          name: string
          question_bank_type_id: string | null
          subject_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          question_bank_type_id?: string | null
          subject_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          question_bank_type_id?: string | null
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "papers_question_bank_type_id_fkey"
            columns: ["question_bank_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "papers_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_settings: {
        Row: {
          account_name: string | null
          account_number: string
          course_id: string | null
          created_at: string
          custom_method_name: string | null
          id: string
          is_active: boolean | null
          method: Database["public"]["Enums"]["payment_method"]
          payment_type: Database["public"]["Enums"]["payment_type"]
          updated_at: string
        }
        Insert: {
          account_name?: string | null
          account_number: string
          course_id?: string | null
          created_at?: string
          custom_method_name?: string | null
          id?: string
          is_active?: boolean | null
          method: Database["public"]["Enums"]["payment_method"]
          payment_type?: Database["public"]["Enums"]["payment_type"]
          updated_at?: string
        }
        Update: {
          account_name?: string | null
          account_number?: string
          course_id?: string | null
          created_at?: string
          custom_method_name?: string | null
          id?: string
          is_active?: boolean | null
          method?: Database["public"]["Enums"]["payment_method"]
          payment_type?: Database["public"]["Enums"]["payment_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_settings_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          coupon_id: string | null
          course_id: string
          created_at: string
          expires_at: string | null
          gateway_invoice_id: string | null
          gateway_response: Json | null
          gateway_type: string | null
          id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          rejection_reason: string | null
          sender_number: string
          status: Database["public"]["Enums"]["payment_status"]
          transaction_id: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          coupon_id?: string | null
          course_id: string
          created_at?: string
          expires_at?: string | null
          gateway_invoice_id?: string | null
          gateway_response?: Json | null
          gateway_type?: string | null
          id?: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          rejection_reason?: string | null
          sender_number: string
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          coupon_id?: string | null
          course_id?: string
          created_at?: string
          expires_at?: string | null
          gateway_invoice_id?: string | null
          gateway_response?: Json | null
          gateway_type?: string | null
          id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          rejection_reason?: string | null
          sender_number?: string
          status?: Database["public"]["Enums"]["payment_status"]
          transaction_id?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          ban_reason: string | null
          banned_at: string | null
          class: string | null
          created_at: string
          email: string | null
          full_name: string | null
          has_completed_tour: boolean | null
          id: string
          is_banned: boolean | null
          phone: string | null
          profile_photo_url: string | null
          roll_number: string
          unicode_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ban_reason?: string | null
          banned_at?: string | null
          class?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          has_completed_tour?: boolean | null
          id?: string
          is_banned?: boolean | null
          phone?: string | null
          profile_photo_url?: string | null
          roll_number: string
          unicode_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ban_reason?: string | null
          banned_at?: string | null
          class?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          has_completed_tour?: boolean | null
          id?: string
          is_banned?: boolean | null
          phone?: string | null
          profile_photo_url?: string | null
          roll_number?: string
          unicode_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          created_at: string
          id: string
          subscription_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          subscription_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          subscription_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      question_bank_relations: {
        Row: {
          created_at: string
          id: string
          related_type_id: string
          source_type_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          related_type_id: string
          source_type_id: string
        }
        Update: {
          created_at?: string
          id?: string
          related_type_id?: string
          source_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_bank_relations_related_type_id_fkey"
            columns: ["related_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_bank_relations_source_type_id_fkey"
            columns: ["source_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
        ]
      }
      question_bank_types: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      question_question_bank_types: {
        Row: {
          created_at: string
          id: string
          question_bank_type_id: string
          question_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          question_bank_type_id: string
          question_id: string
        }
        Update: {
          created_at?: string
          id?: string
          question_bank_type_id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_question_bank_types_question_bank_type_id_fkey"
            columns: ["question_bank_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "question_question_bank_types_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          correct_answer: string
          created_at: string
          created_by: string | null
          difficulty: string | null
          explanation: string | null
          id: string
          image_url: string | null
          is_latex: boolean | null
          options: Json
          paper_id: string | null
          question_bank_type_id: string | null
          question_text: string
          question_type: string | null
          subject_id: string | null
          unit_id: string | null
          updated_at: string
        }
        Insert: {
          correct_answer: string
          created_at?: string
          created_by?: string | null
          difficulty?: string | null
          explanation?: string | null
          id?: string
          image_url?: string | null
          is_latex?: boolean | null
          options?: Json
          paper_id?: string | null
          question_bank_type_id?: string | null
          question_text: string
          question_type?: string | null
          subject_id?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          correct_answer?: string
          created_at?: string
          created_by?: string | null
          difficulty?: string | null
          explanation?: string | null
          id?: string
          image_url?: string | null
          is_latex?: boolean | null
          options?: Json
          paper_id?: string | null
          question_bank_type_id?: string | null
          question_text?: string
          question_type?: string | null
          subject_id?: string | null
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_paper_id_fkey"
            columns: ["paper_id"]
            isOneToOne: false
            referencedRelation: "papers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_question_bank_type_id_fkey"
            columns: ["question_bank_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          permission_key: string
          permission_name: string
          role: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          permission_key: string
          permission_name: string
          role: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          permission_key?: string
          permission_name?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      running_routines: {
        Row: {
          course_id: string
          created_at: string
          id: string
          routine_data: Json | null
          updated_at: string
          user_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          routine_data?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          routine_data?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "running_routines_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          created_at: string
          id: string
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          created_at?: string
          id?: string
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          created_at?: string
          id?: string
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      subjects: {
        Row: {
          created_at: string
          id: string
          name: string
          question_bank_type_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          question_bank_type_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          question_bank_type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subjects_question_bank_type_id_fkey"
            columns: ["question_bank_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
        ]
      }
      test_exam_config: {
        Row: {
          created_at: string
          display_order: number
          exam_id: string
          id: string
          is_mandatory: boolean
          is_replacement: boolean
          marks_allocation: number
          optional_group_id: string | null
          question_count: number
          subject_id: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          exam_id: string
          id?: string
          is_mandatory?: boolean
          is_replacement?: boolean
          marks_allocation?: number
          optional_group_id?: string | null
          question_count?: number
          subject_id: string
        }
        Update: {
          created_at?: string
          display_order?: number
          exam_id?: string
          id?: string
          is_mandatory?: boolean
          is_replacement?: boolean
          marks_allocation?: number
          optional_group_id?: string | null
          question_count?: number
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_exam_config_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_exam_config_optional_group_id_fkey"
            columns: ["optional_group_id"]
            isOneToOne: false
            referencedRelation: "test_exam_optional_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_exam_config_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      test_exam_optional_groups: {
        Row: {
          allow_replacement: boolean
          created_at: string
          display_order: number
          exam_id: string
          group_name: string
          id: string
        }
        Insert: {
          allow_replacement?: boolean
          created_at?: string
          display_order?: number
          exam_id: string
          group_name?: string
          id?: string
        }
        Update: {
          allow_replacement?: boolean
          created_at?: string
          display_order?: number
          exam_id?: string
          group_name?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_exam_optional_groups_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      test_exam_subject_questions: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          marks: number
          question_id: string
          question_order: number
          subject_id: string
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          marks?: number
          question_id: string
          question_order?: number
          subject_id: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          marks?: number
          question_id?: string
          question_order?: number
          subject_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_exam_subject_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_exam_subject_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_exam_subject_questions_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      units: {
        Row: {
          created_at: string
          id: string
          name: string
          paper_id: string
          question_bank_type_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          paper_id: string
          question_bank_type_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          paper_id?: string
          question_bank_type_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "units_paper_id_fkey"
            columns: ["paper_id"]
            isOneToOne: false
            referencedRelation: "papers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_question_bank_type_id_fkey"
            columns: ["question_bank_type_id"]
            isOneToOne: false
            referencedRelation: "question_bank_types"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          title: string
          url: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          title: string
          url?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          title?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      profiles_limited: {
        Row: {
          ban_reason: string | null
          banned_at: string | null
          class: string | null
          created_at: string | null
          full_name: string | null
          id: string | null
          is_banned: boolean | null
          profile_photo_url: string | null
          roll_number: string | null
          unicode_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          ban_reason?: string | null
          banned_at?: string | null
          class?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          is_banned?: boolean | null
          profile_photo_url?: string | null
          roll_number?: string | null
          unicode_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          ban_reason?: string | null
          banned_at?: string | null
          class?: string | null
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          is_banned?: boolean | null
          profile_photo_url?: string | null
          roll_number?: string | null
          unicode_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_submit_to_form: { Args: { form_uuid: string }; Returns: boolean }
      can_submit_to_private_form: {
        Args: { form_uuid: string }
        Returns: boolean
      }
      generate_roll_number: { Args: never; Returns: string }
      generate_unicode_id: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_private_active_form: { Args: { p_form_id: string }; Returns: boolean }
      is_public_active_form: { Args: { p_form_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "student"
      exam_type: "live" | "practice" | "test"
      payment_method: "bkash" | "nagad" | "rocket" | "other"
      payment_status: "pending" | "verified" | "rejected"
      payment_type: "send_money" | "payment" | "cashout"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "student"],
      exam_type: ["live", "practice", "test"],
      payment_method: ["bkash", "nagad", "rocket", "other"],
      payment_status: ["pending", "verified", "rejected"],
      payment_type: ["send_money", "payment", "cashout"],
    },
  },
} as const
