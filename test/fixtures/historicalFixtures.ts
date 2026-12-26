/**
 * Historical Documents Test Fixtures
 *
 * Sample historical documents for testing LocalDataAdapter
 */

interface DocumentSection {
  question_number?: string;
  question?: string;
  answer?: string;
  scripture?: string[];
  chapter?: string;
  title?: string;
  content?: string;
  topics: string[];
}
interface HistoricalDocument {
  title: string;
  type: string;
  date: string;
  topics: string[];
  sections: DocumentSection[];
}

export const SAMPLE_CATECHISM_QUESTION: DocumentSection = {
  question_number: '1',
  question: 'What is the chief end of man?',
  answer: 'Man\'s chief end is to glorify God, and to enjoy him forever.',
  scripture: ['1 Corinthians 10:31', 'Romans 11:36', 'Psalm 73:25-26'],
  topics: ['God', 'worship', 'purpose']
};

export const SAMPLE_CONFESSION_CHAPTER: DocumentSection = {
  chapter: '1',
  title: 'Of the Holy Scripture',
  content: 'The Holy Scripture is the only sufficient, certain, and infallible rule of all saving knowledge, faith, and obedience.',
  topics: ['Scripture', 'revelation', 'authority']
};

export const SAMPLE_CREED_SECTION: DocumentSection = {
  title: 'The Apostles\' Creed',
  content: 'I believe in God, the Father almighty, creator of heaven and earth. I believe in Jesus Christ, his only Son, our Lord...',
  topics: ['Trinity', 'faith', 'creed']
};

export const SAMPLE_WSC_DOCUMENT: HistoricalDocument = {
  title: 'Westminster Shorter Catechism',
  type: 'catechism',
  date: '1647',
  topics: ['Reformed', 'Protestant', 'Westminster'],
  sections: [
    {
      question_number: '1',
      question: 'What is the chief end of man?',
      answer: 'Man\'s chief end is to glorify God, and to enjoy him forever.',
      topics: ['God', 'worship', 'purpose']
    },
    {
      question_number: '2',
      question: 'What rule hath God given to direct us how we may glorify and enjoy him?',
      answer: 'The Word of God, which is contained in the Scriptures of the Old and New Testaments, is the only rule to direct us how we may glorify and enjoy him.',
      topics: ['Scripture', 'revelation', 'authority']
    },
    {
      question_number: '10',
      question: 'How did God create man?',
      answer: 'God created man male and female, after his own image, in knowledge, righteousness, and holiness, with dominion over the creatures.',
      topics: ['creation', 'humanity', 'image of God']
    }
  ]
};

export const SAMPLE_BALTIMORE_DOCUMENT: HistoricalDocument = {
  title: 'Baltimore Catechism',
  type: 'catechism',
  date: '1885',
  topics: ['Catholic', 'catechism'],
  sections: [
    {
      question_number: '1',
      question: 'Who made the world?',
      answer: 'God made the world.',
      topics: ['creation', 'God']
    },
    {
      question_number: '100',
      question: 'What is grace?',
      answer: 'Grace is a supernatural gift of God bestowed on us through the merits of Jesus Christ for our salvation.',
      topics: ['grace', 'salvation', 'merit']
    }
  ]
};

export const SAMPLE_CONFESSION_DOCUMENT: HistoricalDocument = {
  title: 'Westminster Confession of Faith',
  type: 'confession',
  date: '1646',
  topics: ['Reformed', 'Protestant', 'Westminster'],
  sections: [
    {
      chapter: '1',
      title: 'Of the Holy Scripture',
      content: 'Although the light of nature, and the works of creation and providence do so far manifest the goodness, wisdom, and power of God, as to leave men unexcusable; yet are they not sufficient to give that knowledge of God, and of his will, which is necessary unto salvation.',
      topics: ['Scripture', 'revelation', 'authority']
    },
    {
      chapter: '2',
      title: 'Of God, and of the Holy Trinity',
      content: 'There is but one only, living, and true God, who is infinite in being and perfection, a most pure spirit, invisible, without body, parts, or passions; immutable, immense, eternal, incomprehensible, almighty, most wise, most holy, most free, most absolute.',
      topics: ['Trinity', 'attributes of God', 'theology']
    }
  ]
};

export const SAMPLE_CREED_DOCUMENT: HistoricalDocument = {
  title: 'Nicene Creed',
  type: 'creed',
  date: '325',
  topics: ['Trinity', 'ecumenical', 'Christology'],
  sections: [
    {
      title: 'The Nicene Creed',
      content: 'We believe in one God, the Father Almighty, Maker of heaven and earth, and of all things visible and invisible. And in one Lord Jesus Christ, the only-begotten Son of God, begotten of the Father before all worlds...',
      topics: ['Trinity', 'faith', 'Jesus Christ']
    }
  ]
};

export const ORDINAL_SEARCHES = [
  { query: 'first question', expectedNumber: '1' },
  { query: 'second question', expectedNumber: '2' },
  { query: 'tenth question', expectedNumber: '10' },
  { query: 'hundredth question', expectedNumber: '100' }
];

export const NUMBER_SEARCHES = [
  { query: '1', expectedNumber: '1' },
  { query: 'Q1', expectedNumber: '1' },
  { query: 'Question 1', expectedNumber: '1' },
  { query: '100', expectedNumber: '100' },
  { query: 'Q100', expectedNumber: '100' },
  { query: 'Question 100', expectedNumber: '100' }
];

export const TOPIC_SEARCHES = [
  { query: 'grace', expectedTopics: ['grace', 'salvation'] },
  { query: 'Scripture', expectedTopics: ['Scripture', 'revelation', 'authority'] },
  { query: 'Trinity', expectedTopics: ['Trinity', 'faith'] }
];

export const DOCUMENT_TYPES = {
  catechism: ['Westminster Shorter Catechism', 'Baltimore Catechism'],
  confession: ['Westminster Confession of Faith'],
  creed: ['Nicene Creed']
};

export const MULTI_WORD_QUERIES = [
  { query: 'chief end man', expectedMatch: 'What is the chief end of man?' },
  { query: 'Holy Scripture', expectedMatch: 'Of the Holy Scripture' },
  { query: 'supernatural gift God', expectedMatch: 'grace' }
];

export const fictionalPublications = [
  ['invented-horology', 'The Amber Clock', 'Sage Aster'],
  ['invented-craft', 'A Study of Craft', 'Lumen Birch'],
] as const;

// Insert an active, addressable body under the real 0011 constraints.
export function hierarchyStatements(id: string, title: string, author: string): [string, ...string[]][] {
  const hash = 'a'.repeat(64);
  const body = 'The clockmaker measured amber crystals in heaven.';
  const uri = 'theologai://documents/' + id;
  const coverage = JSON.stringify({
    statement: 'One chapter only.', completeness: 'partial',
    descriptors: [{ relationship: 'included', label: 'One', address: { scheme: 'chapter', start: '1', end: null } }],
  });
  return [
    ["INSERT INTO historical_source_packs VALUES (?,'1','test',?,?)", id, hash,id],
    ["INSERT INTO historical_works VALUES (?,?,'unknown','[]')", id, title],
    ["INSERT INTO historical_editions VALUES (?,?,?,'en','{}','test','1','verified',null,'2026-01-01T00:00:00Z','{}','{}','{}')", id,id,id],
    [`INSERT INTO historical_edition_hierarchies VALUES (?,?,?,?,'local_only_active','test','{"maxDepth":1,"levels":[{"depth":1,"nodeKind":"chapter","parentNodeKinds":[],"bodyRequired":true,"bodyKinds":["chapter"]}]}',
        ?,?,?,?,?,?,?,?,?,?,1,1,?,'{"status":"local_only_active","sourceLabel":"Test"}')`,
      id,id,id,id,...Array<string>(10).fill(hash),coverage],
    ["INSERT INTO historical_edition_hierarchy_bodies VALUES (?,'body','chapter',1,'Motion',?,length(?),?)", id,hash,body,body],
    ["INSERT INTO historical_edition_hierarchy_nodes VALUES (?,'chapter:1',null,'chapter','body',1,1,1,'One','Motion')", id],
    [`INSERT INTO historical_hierarchy_publications VALUES (?,?,?,?,?,'hierarchy_nodes_v1',?,
        'historical-hierarchy-browse-cursor-v1',?,10,8192,8192,8192,8192,?,'active')`,
      id,id,id,title,JSON.stringify({ creators: [{ name: author, role: 'author' }], documentType: 'Treatise',
        language: 'English', editionLabel: 'Test', rightsStatus: 'Test', territoryCaveat: 'Test' }),coverage,hash,uri],
    [`INSERT INTO historical_passages (work,ref,group_ref,role,ordinal,source_uri,hierarchy_id,body_key,
      start_character,characters,composition_start,composition_end) VALUES (?,'one','one','source_section',1,?,?,'body',1,length(?),1540,1550)`,
      id,uri + '#node-chapter:1',id,body],
    ["INSERT INTO historical_edition_hierarchy_bodies_fts(historical_edition_hierarchy_bodies_fts) VALUES ('rebuild')"],
  ];
}
