CREATE TABLE story_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  whatsapp VARCHAR(30),
  description TEXT NOT NULL,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX story_submissions_created_at_idx
  ON story_submissions (created_at DESC);

CREATE TABLE sponsorship_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  whatsapp VARCHAR(30) NOT NULL,
  person_type VARCHAR(20) NOT NULL
    CHECK (person_type IN ('individual', 'company')),
  company_name VARCHAR(160),
  company_description TEXT,
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  logo_url VARCHAR(2048),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  consented_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (person_type != 'company' OR (
    company_name IS NOT NULL AND company_description IS NOT NULL
  )),
  CHECK (NOT is_active OR logo_url IS NOT NULL)
);

CREATE INDEX sponsorship_inquiries_created_at_idx
  ON sponsorship_inquiries (created_at DESC);
CREATE INDEX sponsorship_inquiries_active_idx
  ON sponsorship_inquiries (is_active)
  WHERE is_active = TRUE;
