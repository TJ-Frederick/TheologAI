/**
 * Historical document service using SQLite repository.
 */

import type {
  IHistoricalDocumentRepository, DocumentInfo, DocumentSection,
  HistoricalDocumentDeliveryProfile, HistoricalSectionBrowseBoundary, ResolvedHistoricalSection,
  HistoricalSectionSummary,
} from '../../kernel/repositories.js';
import type { HistoricalPassage, HistoricalCitation } from '../../kernel/historicalPassage.js';
import { parseReference } from '../../kernel/reference.js';
import { ValidationError, NotFoundError } from '../../kernel/errors.js';

interface PassagePage extends HistoricalPassage {
  offset: number;
  endOffset: number;
  revision?: string;
  nextOffset?: number;
}

interface HistoricalCatalogEntry {
  document: DocumentInfo;
  profile: HistoricalDocumentDeliveryProfile;
}

interface StoredHistoricalCatalogEntry {
  document: DocumentInfo;
  profile: HistoricalDocumentDeliveryProfile | undefined;
}

type HistoricalCatalogRepository = IHistoricalDocumentRepository & {
  passageWindow?(work: string, ref: string, radius: number, offset?: number): HistoricalPassage[] | Promise<HistoricalPassage[]>;
  corpusRevision?(): string | undefined | Promise<string | undefined>;
  explicitCitations?(book: number, chapter: number, first: number, last: number, works?: string[]): HistoricalCitation[] | Promise<HistoricalCitation[]>;
  listDocumentsWithProfiles?(): StoredHistoricalCatalogEntry[] | Promise<StoredHistoricalCatalogEntry[]>;
};

export class HistoricalDocumentService {
  constructor(private repo: HistoricalCatalogRepository) {}

  async readPassage(work: string, ref: string, radius: number, offset = 0, revision?: string) {
    if (!Number.isSafeInteger(offset) || offset < 0 || (offset > 0 && !revision)) {
      throw new ValidationError('offset', 'Use a nonnegative code-point offset and the same passage revision when continuing.');
    }
    const rows = await this.repo.passageWindow?.(work, ref, offset ? 0 : radius, offset);
    const selected = rows?.find(row => row.ref === ref);
    if (!rows || !selected) throw new NotFoundError('passage', 'No exact passage for this work and reference.');
    if (offset >= selected.characters) throw new ValidationError('offset', 'Offset is outside this passage.');
    const corpus = rows.some(row => row.characters > 8192) ? await this.repo.corpusRevision?.() : undefined;
    const passages = await Promise.all(rows.map(async (row): Promise<PassagePage> => {
      const endOffset = offset + Array.from(row.text).length;
      if (endOffset !== Math.min(row.characters, offset + 8192)) throw new Error('Incomplete passage span');
      const page = { ...row, offset, endOffset };
      if (row.characters <= 8192) return page;
      if (!corpus || !/^[a-f0-9]{64}$/.test(corpus)) throw new Error('Missing corpus revision');
      const binding = JSON.stringify([corpus, row.work, row.ref, row.sourceUri, row.characters]);
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(binding));
      const revision = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
      return { ...page, revision, ...(endOffset < row.characters ? { nextOffset: endOffset } : {}) };
    }));
    const anchor = passages.find(row => row.ref === ref)!;
    if (revision !== undefined && revision !== anchor.revision) {
      throw new ValidationError('revision', 'This passage revision has changed. Read the first page again.');
    }
    const relatedRefs: string[] = [];
    if (selected.role === 'objection' || selected.role === 'reply') {
      const number = /\d+$/.exec(ref)?.[0];
      relatedRefs.push(selected.groupRef + '.respondeo');
      if (number) relatedRefs.push(selected.groupRef + (selected.role === 'reply' ? '.objection' : '.reply') + number);
    }
    return { work, ref, passages, relatedRefs };
  }

  async scriptureCitations(reference: string, works?: string[]) {
    const { book, chapter, startVerse, endVerse } = parseReference(reference);
    if (!startVerse) throw new ValidationError('scripture', 'Supply a verse or a same-chapter verse range.');
    if (!this.repo.explicitCitations) throw new Error('Historical citation index unavailable');
    const rows = await this.repo.explicitCitations(book.number, chapter, startVerse, endVerse ?? startVerse, works);
    return { reference, hits: rows.slice(0, 50), more: rows.length > 50 };
  }

  /** List all available documents */
  async listDocuments(): Promise<DocumentInfo[]> {
    return await this.repo.listDocuments();
  }

  async listDocumentsWithProfiles(): Promise<HistoricalCatalogEntry[]> {
    if (!this.repo.listDocumentsWithProfiles) {
      const documents = await this.listDocuments();
      return Promise.all(documents.map(async document => ({
        document,
        profile: await this.getDeliveryProfile(document.id),
      })));
    }

    return (await this.repo.listDocumentsWithProfiles()).map(({ document, profile }) => ({
      document,
      profile: this.requireDeliveryProfile(document.id, profile),
    }));
  }

  /** Get a document by ID or name */
  async getDocument(idOrName: string): Promise<DocumentInfo> {
    const doc = await this.repo.getDocument(idOrName) ?? await this.repo.findDocumentByName(idOrName);
    if (!doc) {
      throw new NotFoundError('document', `Document not found: "${idOrName}"`);
    }
    return doc;
  }

  /** Get all sections of a document */
  async getSections(documentId: string): Promise<DocumentSection[]> {
    return await this.repo.getSections(documentId);
  }

  /** Get a specific section by number */
  async getSection(documentId: string, sectionNumber: string): Promise<DocumentSection> {
    const section = await this.repo.getSection(documentId, sectionNumber);
    if (!section) {
      throw new NotFoundError('section', `Section ${sectionNumber} not found in "${documentId}"`);
    }
    return section;
  }

  async getDeliveryProfile(documentId: string): Promise<HistoricalDocumentDeliveryProfile> {
    return this.requireDeliveryProfile(documentId, await this.repo.getDeliveryProfile(documentId));
  }

  private requireDeliveryProfile(
    documentId: string,
    profile: HistoricalDocumentDeliveryProfile | undefined,
  ): HistoricalDocumentDeliveryProfile {
    if (!profile) throw new NotFoundError('document', `Historical delivery profile not found for "${documentId}"`);
    return profile;
  }

  async resolveSection(documentId: string, sectionId: string): Promise<ResolvedHistoricalSection> {
    const section = await this.repo.resolveSection(documentId, sectionId);
    if (!section) throw new NotFoundError('section', `Section ${sectionId} not found in "${documentId}"`);
    return section;
  }

  async browseHistoricalSectionSummaries(
    documentId: string,
    after: HistoricalSectionBrowseBoundary | undefined,
    limit: number,
  ): Promise<HistoricalSectionSummary[]> {
    return await this.repo.browseHistoricalSectionSummaries(documentId, after, limit);
  }

  async hasHistoricalSectionBoundary(documentId: string, boundary: HistoricalSectionBrowseBoundary): Promise<boolean> {
    return await this.repo.hasHistoricalSectionBoundary(documentId, boundary);
  }

  /** Search across all documents */
  async search(query: string, limit?: number): Promise<DocumentSection[]> {
    return await this.repo.search(query, limit);
  }

  async searchResolvedSections(query: string, limit?: number, offset = 0): Promise<ResolvedHistoricalSection[]> {
    return await this.repo.searchResolvedSections(query, limit, offset);
  }

  /** Find document by name with fuzzy matching */
  async findDocument(name: string): Promise<DocumentInfo | undefined> {
    return await this.repo.findDocumentByName(name);
  }
}
