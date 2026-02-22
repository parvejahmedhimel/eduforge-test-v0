-- Add gateway columns to payments table
ALTER TABLE payments 
ADD COLUMN IF NOT EXISTS gateway_type TEXT DEFAULT 'manual',
ADD COLUMN IF NOT EXISTS gateway_invoice_id TEXT,
ADD COLUMN IF NOT EXISTS gateway_response JSONB,
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Create index for fast lookup on gateway_invoice_id
CREATE INDEX IF NOT EXISTS idx_payments_gateway_invoice 
ON payments(gateway_invoice_id) WHERE gateway_invoice_id IS NOT NULL;

-- Add online payment settings to site_settings
INSERT INTO site_settings (key, value) VALUES 
('online_payment', '{"enabled": false, "base_url": "", "api_key": ""}')
ON CONFLICT (key) DO NOTHING;