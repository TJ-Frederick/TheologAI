// Always use the edition body which owns the span. A request reads at most
// three excerpts, even when a legacy source unit is an entire book.
export const PASSAGE_WINDOW = `SELECT p.work, p.ref, p.role, p.group_ref AS groupRef, p.ordinal,
  p.source_uri AS sourceUri, p.characters,
  substr(COALESCE(d.content,b.content),p.start_character,min(p.characters,8192)) AS text
  FROM historical_passages anchor JOIN historical_passages p
    ON p.work=anchor.work AND p.ordinal BETWEEN anchor.ordinal-? AND anchor.ordinal+?
  LEFT JOIN document_sections d ON d.id=p.section_id
  LEFT JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=p.hierarchy_id AND b.body_key=p.body_key
  WHERE anchor.work=? AND anchor.ref=? ORDER BY p.ordinal`;

export const EXPLICIT_CITATIONS = `WITH matches AS (
  SELECT p.id, c.printed, max(0, min(c.position) - 160) AS excerpt_start
  FROM historical_scripture_citations c JOIN historical_passages p ON p.id=c.passage_id
  WHERE c.book=? AND c.chapter=? AND c.first_verse<=? AND c.last_verse>=?
  GROUP BY p.id, c.printed
  ORDER BY p.composition_start IS NULL, p.composition_start, p.composition_end, p.work, p.ordinal, c.printed
  LIMIT 51
)
SELECT p.work, p.ref, p.source_uri AS sourceUri, m.printed,
  'theologai://passages/' || p.work || '/' || p.ref AS passageUri,
  p.composition_start AS compositionStart, p.composition_end AS compositionEnd,
  substr(COALESCE(d.content,b.content), p.start_character + m.excerpt_start,
         min(500, p.characters - m.excerpt_start)) AS excerpt
FROM matches m JOIN historical_passages p ON p.id=m.id
LEFT JOIN document_sections d ON d.id=p.section_id
LEFT JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=p.hierarchy_id AND b.body_key=p.body_key
ORDER BY compositionStart IS NULL, compositionStart, compositionEnd, p.work, p.ordinal, m.printed`;
