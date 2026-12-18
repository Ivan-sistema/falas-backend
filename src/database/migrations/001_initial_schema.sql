CREATE TABLE admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(254) NOT NULL UNIQUE CHECK (email = LOWER(email)),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(40) NOT NULL,
  headline VARCHAR(120) NOT NULL,
  summary VARCHAR(1000) NOT NULL,
  author VARCHAR(80) NOT NULL,
  image_url VARCHAR(2048) NOT NULL DEFAULT '',
  reading_time SMALLINT NOT NULL DEFAULT 1 CHECK (reading_time > 0),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX stories_public_order_idx
  ON stories (published, sort_order, created_at DESC);
