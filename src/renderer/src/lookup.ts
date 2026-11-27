import {
  EMPTY_BOOK,
  type Book,
  type BookInput,
  type IsbnResult,
  type ReadStatus,
  type SearchHit
} from '@shared/types'
import { classifyCode, type MediaType } from '@shared/media'
import { toIsbn13 } from '@shared/isbn'
import type { Translate } from '@shared/i18n'
import { mergeResults } from '@shared/merge'

export interface LookupOutcome {
  data: Partial<BookInput>
  sources: string[]
  coverFile: string
}

async function withCover(results: IsbnResult[]): Promise<LookupOutcome> {
  const data = mergeResults(results)
  let coverFile = ''
  for (const r of results) {
    if (!r.coverUrl) continue
    try {
      coverFile = await window.bibcraft.covers.download(r.coverUrl)
      break
    } catch {
      /* nächste Quelle versuchen */
    }
  }
  return { data, sources: results.map((r) => r.source), coverFile }
}

/**
 * ISBN, ISSN oder Barcode nachschlagen, Treffer zusammenführen und das erste
 * verfügbare Cover lokal speichern. Die Medienart ergibt sich aus der Quelle.
 */
export async function fetchMediaData(code: string): Promise<LookupOutcome> {
  return withCover(await window.bibcraft.media.lookupCode(code))
}

/** Vollständige Daten zu einem Treffer der Titelsuche laden */
export async function fetchHitData(hit: SearchHit): Promise<LookupOutcome> {
  return withCover([await window.bibcraft.media.details(hit)])
}

export interface CaptureDefaults {
  mediaType: MediaType | 'auto'
  locationId: number | null
  subjectId: number | null
  readStatus: ReadStatus
}

export type CaptureResult =
  | { state: 'saved'; isbn: string; book: Book; sources: string[] }
  | { state: 'notfound'; isbn: string; book: Book }
  | { state: 'duplicate'; isbn: string; book: Book }

/** ISBN-10 wird zu ISBN-13, alles andere bleibt, wie es ist */
export const normalizeCode = (code: string) => (classifyCode(code) === 'isbn' ? toIsbn13(code)! : code)

/**
 * Einen gescannten Code erfassen: Duplikat prüfen, online nachschlagen und den Eintrag anlegen.
 * Ohne Treffer entsteht ein Platzhalter, damit nichts verloren geht.
 */
export async function captureCode(
  code: string,
  defaults: CaptureDefaults,
  t: Translate
): Promise<CaptureResult> {
  const kind = classifyCode(code)
  const isbn = normalizeCode(code)
  const dup = await window.bibcraft.books.findByIsbn(isbn)
  if (dup) return { state: 'duplicate', isbn, book: dup }
  const { data, sources, coverFile } = await fetchMediaData(isbn)
  const { mediaType: chosen, ...rest } = defaults
  // „Automatisch": die Quelle bestimmt die Art; ohne Treffer schließen wir aus dem Code
  const detected: MediaType =
    data.mediaType && data.mediaType !== 'book'
      ? data.mediaType
      : kind === 'isbn'
        ? 'book'
        : kind === 'issn'
          ? 'periodical'
          : 'film'
  const base: BookInput = {
    ...EMPTY_BOOK,
    ...data,
    isbn,
    coverFile,
    ...rest,
    mediaType: chosen === 'auto' ? detected : chosen,
    acquiredDate: ''
  }
  if (!sources.length) {
    const title = kind === 'isbn' ? t('quick.unknownTitle', { isbn }) : t('quick.unknownCode', { code: isbn })
    return { state: 'notfound', isbn, book: await window.bibcraft.books.create({ ...base, title }) }
  }
  return { state: 'saved', isbn, book: await window.bibcraft.books.create(base), sources }
}
