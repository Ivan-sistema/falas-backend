ALTER TABLE admin_users
  ADD COLUMN role VARCHAR(20) NOT NULL DEFAULT 'admin'
    CHECK (role IN ('admin', 'editor')),
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE editor_sections (
  admin_user_id UUID NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  category VARCHAR(40) NOT NULL
    CHECK (category IN ('Cidade', 'Cultura', 'Bem-estar', 'Negócios', 'Mulheres')),
  PRIMARY KEY (admin_user_id, category)
);

ALTER TABLE stories
  ADD COLUMN slug TEXT,
  ADD COLUMN body TEXT NOT NULL DEFAULT '',
  ADD COLUMN image_alt VARCHAR(300) NOT NULL DEFAULT '';

UPDATE stories
SET
  slug = trim(both '-' FROM regexp_replace(
    translate(lower(headline), 'áàãâäéèêëíìîïóòõôöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]+',
    '-',
    'g'
  )),
  body = summary;

UPDATE stories SET slug = 'materia-' || id::text WHERE slug = '';
UPDATE stories SET category = 'Cidade' WHERE category LIKE 'Cidade%';

ALTER TABLE stories
  ALTER COLUMN slug SET NOT NULL;

CREATE UNIQUE INDEX stories_slug_unique_idx ON stories (slug);

CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(20) NOT NULL CHECK (event_type IN ('page_view', 'story_view')),
  path VARCHAR(255) NOT NULL,
  story_id UUID REFERENCES stories(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX analytics_events_created_at_idx ON analytics_events (created_at DESC);
CREATE INDEX analytics_events_story_id_idx ON analytics_events (story_id)
  WHERE story_id IS NOT NULL;

INSERT INTO analytics_events (event_type, path, story_id)
SELECT 'story_view', '/noticias/' || slug, id
FROM stories
WHERE published = TRUE
ORDER BY sort_order
LIMIT 3;
