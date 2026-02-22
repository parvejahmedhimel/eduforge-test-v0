import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Json } from "@/integrations/supabase/types";

export interface Form {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  is_active: boolean | null;
  is_private: boolean | null;
  created_at: string | null;
  created_by: string | null;
  updated_at: string | null;
}

export interface FormField {
  id: string;
  form_id: string;
  label: string;
  field_type: string;
  placeholder: string | null;
  is_required: boolean | null;
  options: Json | null;
  display_order: number | null;
  created_at: string | null;
}

export interface FormResponse {
  id: string;
  form_id: string;
  user_id: string | null;
  response_data: Json;
  submitted_at: string | null;
}

export interface FormWithFields extends Form {
  form_fields: FormField[];
}

// Fetch all forms (admin)
export const useForms = () => {
  return useQuery({
    queryKey: ["forms"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forms")
        .select(`
          *,
          form_fields(count),
          form_responses(count)
        `)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as (Form & { 
        form_fields: { count: number }[]; 
        form_responses: { count: number }[];
      })[];
    },
  });
};

// Fetch single form by slug (public)
export const useFormBySlug = (slug: string) => {
  return useQuery({
    queryKey: ["form", slug],
    queryFn: async () => {
      if (!slug) return null;
      
      const { data, error } = await supabase
        .from("forms")
        .select(`
          *,
          form_fields(*)
        `)
        .eq("slug", slug)
        .maybeSingle();
      
      if (error) throw error;
      
      if (data?.form_fields) {
        data.form_fields = data.form_fields.sort(
          (a: FormField, b: FormField) => (a.display_order || 0) - (b.display_order || 0)
        );
      }
      
      return data as FormWithFields | null;
    },
    enabled: !!slug,
  });
};

// Fetch form responses
export const useFormResponses = (formId: string) => {
  return useQuery({
    queryKey: ["form-responses", formId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("form_responses")
        .select("*")
        .eq("form_id", formId)
        .order("submitted_at", { ascending: false });
      
      if (error) throw error;
      return data as FormResponse[];
    },
    enabled: !!formId,
  });
};

// Create new form
export const useCreateForm = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (form: Partial<Form>) => {
      const { data, error } = await supabase
        .from("forms")
        .insert(form as any)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
    },
  });
};

// Update form
export const useUpdateForm = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Form> & { id: string }) => {
      const { data, error } = await supabase
        .from("forms")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
      queryClient.invalidateQueries({ queryKey: ["form", variables.id] });
    },
  });
};

// Delete form
export const useDeleteForm = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("forms").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
    },
  });
};

// Save form fields (bulk upsert)
export const useSaveFormFields = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({
      formId,
      fields,
    }: {
      formId: string;
      fields: Partial<FormField>[];
    }) => {
      // First delete existing fields for this form
      const { error: deleteError } = await supabase
        .from("form_fields")
        .delete()
        .eq("form_id", formId);
      
      if (deleteError) throw deleteError;

      // Then insert all fields
      if (fields.length > 0) {
        const fieldsToInsert = fields.map((f) => ({
          form_id: formId,
          label: f.label,
          field_type: f.field_type,
          placeholder: f.placeholder,
          is_required: f.is_required,
          options: f.options,
          display_order: f.display_order,
        }));

        const { error: insertError } = await supabase
          .from("form_fields")
          .insert(fieldsToInsert);
        
        if (insertError) throw insertError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["forms"] });
    },
  });
};

// Submit form response
export const useSubmitFormResponse = () => {
  return useMutation({
    mutationFn: async ({
      formId,
      responseData,
    }: {
      formId: string;
      responseData: Record<string, any>;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      
      const { error } = await supabase
        .from("form_responses")
        .insert({
          form_id: formId,
          user_id: userData.user?.id || null,
          response_data: responseData,
        });
      
      if (error) throw error;
      return { success: true };
    },
  });
};

// Delete form response
export const useDeleteFormResponse = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("form_responses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["form-responses"] });
    },
  });
};
