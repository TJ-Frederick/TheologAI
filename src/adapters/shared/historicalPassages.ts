export const CORPUS_REVISION = "SELECT value FROM theologai_metadata WHERE key='corpus_manifest_sha256'";

// Always use the edition body which owns the span. A request reads at most
// three excerpts, even when a legacy source unit is an entire book.
export function passageWindowSql(work: string, ref: string, continued = false): string {
  // Continuations read just the anchor. Both substr coordinates count Unicode code points.
  const start = continued ? ' + ?' : '';
  const remaining = continued ? ' - ?' : '';
  if (!['westminster-confession', 'council-of-trent'].includes(work) || !/^\d+$/.test(ref)) return `SELECT p.work, p.ref, p.role, p.group_ref AS groupRef, p.ordinal,
  p.source_uri AS sourceUri, p.characters,
  substr(COALESCE(d.content,b.content),p.start_character${start},min(max(0,p.characters${remaining}),8192)) AS text
  FROM historical_passages anchor JOIN historical_passages p
    ON p.work=anchor.work AND p.ordinal BETWEEN anchor.ordinal-? AND anchor.ordinal+?
  LEFT JOIN document_sections d ON d.id=p.section_id
  LEFT JOIN historical_edition_hierarchy_bodies b ON b.hierarchy_id=p.hierarchy_id AND b.body_key=p.body_key
  WHERE anchor.work=? AND anchor.ref=? ORDER BY p.ordinal`;

  // Numeric compatibility URIs still open whole source sections.
  return `SELECT i.document_id AS work, i.section_key AS ref, 'source_section' AS role, i.section_key AS groupRef,
    i.source_ordinal AS ordinal, 'theologai://documents/' || i.document_id || '#section-' || i.section_key AS sourceUri,
    length(ds.content) AS characters, substr(ds.content,1${start},min(max(0,length(ds.content)${remaining}),8192)) AS text
    FROM historical_section_identities anchor JOIN historical_section_identities i
      ON anchor.document_id=i.document_id AND i.source_ordinal BETWEEN anchor.source_ordinal-? AND anchor.source_ordinal+?
    JOIN document_sections ds ON ds.id=i.document_section_id
    WHERE anchor.document_id=? AND anchor.section_key=? ORDER BY i.source_ordinal`;
}

export const PASSAGE_WINDOW = passageWindowSql('', '');

export function explicitCitationsSql(restricted: boolean) {
  return `WITH matches AS (
  SELECT p.id, c.printed, max(0, min(c.position) - 160) AS excerpt_start
  FROM historical_scripture_citations c JOIN historical_passages p ON p.id=c.passage_id
  WHERE c.book=? AND c.chapter=? AND c.first_verse<=? AND c.last_verse>=?
    ${restricted ? 'AND p.work IN (SELECT value FROM json_each(?))' : ''}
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
}

export const EXPLICIT_CITATIONS = explicitCitationsSql(false);
