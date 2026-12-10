CREATE TABLE public.payout_sources (
  kind text PRIMARY KEY CHECK (kind IN ('bank','easypaisa','jazzcash')),
  is_selected boolean NOT NULL DEFAULT false,
  bank_name text NOT NULL DEFAULT '',
  account_title text NOT NULL DEFAULT '',
  account_number text NOT NULL DEFAULT '',
  merchant_id text NOT NULL DEFAULT '',
  api_key text NOT NULL DEFAULT '',
  balance_pkr numeric NOT NULL DEFAULT 0 CHECK (balance_pkr >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payout_sources_one_selected ON public.payout_sources (is_selected) WHERE is_selected;
ALTER TABLE public.payout_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.payout_sources FROM anon, authenticated;
INSERT INTO public.payout_sources (kind, is_selected) VALUES ('bank', true), ('easypaisa', false), ('jazzcash', false);
ALTER TABLE public.withdraw_requests ADD COLUMN IF NOT EXISTS payout_source text, ADD COLUMN IF NOT EXISTS payout_transaction_id text;