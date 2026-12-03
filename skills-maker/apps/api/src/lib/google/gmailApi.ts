// ─────────────────────────────────────────────────────────────────────────────
// Minimal Gmail REST client (no googleapis dependency — plain fetch on Node 18+).
// Read-only: it lists and reads threads, never mutates the mailbox. MIME payloads are
// flattened into a plain-text body + attachment metadata; attachment bytes are never fetched.
// ─────────────────────────────────────────────────────────────────────────────

const API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me'

/** Thrown when Google rejects the credentials — the caller turns this into `needsReconnect`. */
export class GmailAuthError extends Error {}

interface GmailHeader {
  name?: string
  value?: string
}

interface GmailPayload {
  mimeType?: string
  filename?: string
  headers?: GmailHeader[]
  body?: { data?: string; size?: number; attachmentId?: string }
  parts?: GmailPayload[]
}

interface GmailMessageRaw {
  id?: string
  threadId?: string
  labelIds?: string[]
  internalDate?: string
  snippet?: string
  payload?: GmailPayload
}

interface GmailThreadRaw {
  id?: string
  messages?: GmailMessageRaw[]
}

export interface GmailAttachment {
  filename: string
  mimeType: string
  sizeBytes: number
}

export interface GmailMessage {
  id: string
  /** Gmail labels — `SENT` / `INBOX` / `UNREAD` drive direction and read state. */
  labelIds: string[]
  fromName: string
  fromEmail: string
  to: string[]
  subject: string
  snippet: string
  date: Date
  bodyText: string
  attachments: GmailAttachment[]
}

export interface GmailThread {
  id: string
  messages: GmailMessage[]
}

async function call<T>(accessToken: string, path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })

  if (response.status === 401 || response.status === 403) {
    throw new GmailAuthError(`Gmail refused the credentials (${response.status}).`)
  }
  if (!response.ok) {
    throw new Error(`Gmail API ${response.status}: ${await response.text()}`)
  }

  return (await response.json()) as T
}

function headerOf(payload: GmailPayload | undefined, name: string): string {
  const lower = name.toLowerCase()
  const found = payload?.headers?.find((h) => h.name?.toLowerCase() === lower)
  return found?.value?.trim() ?? ''
}

function decodeBase64Url(data: string): string {
  return Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')
}

/** Strip tags and decode the handful of entities that survive a plain-text rendering. */
function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Walk the MIME tree collecting the best text rendering and the attachment list.
 * `text/plain` wins over `text/html`, matching how Gmail itself prefers the plain part.
 */
function flattenPayload(payload: GmailPayload | undefined): {
  text: string
  html: string
  attachments: GmailAttachment[]
} {
  const result = { text: '', html: '', attachments: [] as GmailAttachment[] }
  if (!payload) return result

  const visit = (part: GmailPayload) => {
    const mimeType = part.mimeType ?? ''
    const filename = part.filename ?? ''

    if (filename) {
      result.attachments.push({
        filename,
        mimeType: mimeType || 'application/octet-stream',
        sizeBytes: part.body?.size ?? 0,
      })
    } else if (part.body?.data) {
      if (mimeType === 'text/plain' && !result.text) {
        result.text = decodeBase64Url(part.body.data)
      } else if (mimeType === 'text/html' && !result.html) {
        result.html = decodeBase64Url(part.body.data)
      }
    }

    for (const child of part.parts ?? []) visit(child)
  }

  visit(payload)
  return result
}

/** `"Camille Lefèvre <camille@datalia.fr>"` → name + address; a bare address yields an empty name. */
function parseAddress(raw: string): { name: string; email: string } {
  const match = raw.match(/^\s*(.*?)\s*<([^>]+)>\s*$/)
  if (match) {
    return { name: match[1].replace(/^"|"$/g, '').trim(), email: match[2].trim().toLowerCase() }
  }
  return { name: '', email: raw.trim().toLowerCase() }
}

function parseAddressList(raw: string): string[] {
  if (!raw) return []
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
}

function toMessage(raw: GmailMessageRaw): GmailMessage {
  const payload = raw.payload
  const { text, html, attachments } = flattenPayload(payload)
  const from = parseAddress(headerOf(payload, 'From'))
  const internalDate = Number(raw.internalDate)
  const headerDate = headerOf(payload, 'Date')

  return {
    id: raw.id ?? '',
    labelIds: raw.labelIds ?? [],
    fromName: from.name,
    fromEmail: from.email,
    to: parseAddressList(headerOf(payload, 'To')),
    subject: headerOf(payload, 'Subject'),
    snippet: raw.snippet ?? '',
    date: Number.isFinite(internalDate) && internalDate > 0 ? new Date(internalDate) : new Date(headerDate),
    bodyText: text.trim() || htmlToText(html),
    attachments,
  }
}

/** List thread ids matching a Gmail search query (same syntax as the Gmail search box). */
export async function listThreadIds(accessToken: string, query: string, max: number): Promise<string[]> {
  const params = new URLSearchParams({ maxResults: String(Math.min(Math.max(max, 1), 100)) })
  if (query) params.set('q', query)
  const data = await call<{ threads?: { id?: string }[] }>(accessToken, `/threads?${params}`)
  return (data.threads ?? []).map((thread) => thread.id).filter((id): id is string => Boolean(id))
}

/** Fetch one thread with every message fully parsed, oldest first (Gmail's own order). */
export async function getThread(accessToken: string, threadId: string): Promise<GmailThread> {
  const raw = await call<GmailThreadRaw>(accessToken, `/threads/${encodeURIComponent(threadId)}?format=full`)
  return {
    id: raw.id ?? threadId,
    messages: (raw.messages ?? []).map(toMessage),
  }
}

/** The address of the connected mailbox, used to tell sent from received. */
export async function getProfileEmail(accessToken: string): Promise<string> {
  const data = await call<{ emailAddress?: string }>(accessToken, '/profile')
  return (data.emailAddress ?? '').toLowerCase()
}
