-- Insert community settings into site_settings
INSERT INTO site_settings (key, value) 
VALUES ('community', '{"url": "", "is_enabled": false, "title": "কমিউনিটি"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Create forms table
CREATE TABLE public.forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  slug TEXT UNIQUE NOT NULL,
  is_active BOOLEAN DEFAULT true,
  is_private BOOLEAN DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create form_fields table
CREATE TABLE public.form_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  field_type TEXT NOT NULL,
  label TEXT NOT NULL,
  placeholder TEXT,
  is_required BOOLEAN DEFAULT false,
  options JSONB,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create form_responses table
CREATE TABLE public.form_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  user_id UUID,
  response_data JSONB NOT NULL,
  submitted_at TIMESTAMPTZ DEFAULT now()
);

-- Create indexes
CREATE INDEX idx_forms_slug ON forms(slug);
CREATE INDEX idx_forms_is_active ON forms(is_active);
CREATE INDEX idx_form_fields_form_id ON form_fields(form_id);
CREATE INDEX idx_form_fields_display_order ON form_fields(display_order);
CREATE INDEX idx_form_responses_form_id ON form_responses(form_id);
CREATE INDEX idx_form_responses_user_id ON form_responses(user_id);

-- Enable RLS
ALTER TABLE forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_fields ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_responses ENABLE ROW LEVEL SECURITY;

-- Forms policies
CREATE POLICY "Admins and moderators can manage forms"
ON forms FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view active forms"
ON forms FOR SELECT
USING (is_active = true);

-- Form fields policies
CREATE POLICY "Admins and moderators can manage form fields"
ON form_fields FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can view form fields for active forms"
ON form_fields FOR SELECT
USING (EXISTS (
  SELECT 1 FROM forms WHERE forms.id = form_fields.form_id AND forms.is_active = true
));

-- Form responses policies
CREATE POLICY "Admins and moderators can view all responses"
ON form_responses FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Admins and moderators can delete responses"
ON form_responses FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'moderator'::app_role));

CREATE POLICY "Anyone can submit responses"
ON form_responses FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can view their own responses"
ON form_responses FOR SELECT
USING (auth.uid() = user_id);

-- Add trigger for updated_at on forms
CREATE TRIGGER update_forms_updated_at
BEFORE UPDATE ON forms
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();