-- Replace the derived, external-content search index while retaining every source row.
DROP TABLE sections_fts;
CREATE VIRTUAL TABLE sections_fts USING fts5(
  title, content, topics, content='document_sections', content_rowid='id', tokenize='porter unicode61'
);
INSERT INTO sections_fts(sections_fts) VALUES('rebuild');

-- Character spans reference the edition's existing body. SQLite substr uses
-- one-based Unicode code points. Compatibility resources keep their source keys.
CREATE TABLE historical_passages (
  id INTEGER PRIMARY KEY,
  work TEXT NOT NULL,
  ref TEXT NOT NULL,
  group_ref TEXT NOT NULL,
  role TEXT NOT NULL,
  ordinal INTEGER NOT NULL CHECK (ordinal > 0),
  source_uri TEXT NOT NULL,
  section_id INTEGER REFERENCES document_sections(id),
  hierarchy_id TEXT,
  body_key TEXT,
  start_character INTEGER NOT NULL CHECK (start_character > 0),
  characters INTEGER NOT NULL CHECK (characters > 0),
  composition_start INTEGER,
  composition_end INTEGER,
  UNIQUE(work, ref),
  UNIQUE(work, ordinal),
  CHECK ((section_id IS NOT NULL AND hierarchy_id IS NULL AND body_key IS NULL)
      OR (section_id IS NULL AND hierarchy_id IS NOT NULL AND body_key IS NOT NULL)),
  FOREIGN KEY(hierarchy_id, body_key) REFERENCES historical_edition_hierarchy_bodies(hierarchy_id, body_key)
);
CREATE TABLE historical_scripture_citations (
  passage_id INTEGER NOT NULL REFERENCES historical_passages(id),
  position INTEGER NOT NULL,
  book INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  first_verse INTEGER NOT NULL,
  last_verse INTEGER NOT NULL,
  printed TEXT NOT NULL,
  PRIMARY KEY(passage_id, position, book, chapter, first_verse, last_verse, printed)
);
CREATE INDEX historical_scripture_by_verse ON historical_scripture_citations(book, chapter, first_verse, last_verse);
