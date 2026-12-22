CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY,
  access_hash text NOT NULL,
  property_id text NOT NULL CHECK (property_id IN ('urban-abode', 'the-nest', 'serene-villa')),
  unit_id text NOT NULL,
  check_in date NOT NULL,
  check_out date NOT NULL CHECK (check_out > check_in),
  guests integer NOT NULL CHECK (guests > 0),
  guest_name text NOT NULL,
  guest_email text NOT NULL,
  guest_phone text NOT NULL,
  total_paise bigint NOT NULL CHECK (total_paise > 0),
  token_paise bigint NOT NULL CHECK (token_paise > 0 AND token_paise <= total_paise),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','expired','cancelled','refund_required')),
  expires_at timestamptz NOT NULL,
  order_id text UNIQUE,
  payment_id text UNIQUE,
  refund_id text UNIQUE,
  refund_status text CHECK (refund_status IN ('requested','processed','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);
CREATE INDEX IF NOT EXISTS bookings_inventory ON bookings(property_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS bookings_email_time ON bookings(guest_email, created_at);
CREATE TABLE IF NOT EXISTS webhook_events (
  id text PRIMARY KEY,
  processed_at timestamptz NOT NULL DEFAULT now()
);
