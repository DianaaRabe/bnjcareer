import type { Context } from '@/context.js'
import { MailboxDirection, MailboxFolder, MailboxStatus } from '@gql/resolvers-types.js'
import { getGoogleMailboxAccess } from '../emailAccounts/emailAccountsService.js'
import {
  GmailAuthError,
  getThread,
  listThreadIds,
  type GmailMessage,
  type GmailThread,
} from '@/lib/google/gmailApi.js'

// ─────────────────────────────────────────────────────────────────────────────
// Candidate mailbox reading (skill §12, §25). Read-only and strictly scoped to the signed-in
// candidate's OWN connected mailbox — the access token comes from their row, so there is no way
// to address another candidate's mail. Nothing is cached or stored: messages are fetched live
// and never persisted, which keeps the platform out of the business of holding someone's mail.
// ─────────────────────────────────────────────────────────────────────────────

export interface MailboxAttachmentView {
  filename: string
  mimeType: string
  sizeBytes: number
}

export interface MailboxMessageView {
  id: string
  direction: MailboxDirection
  fromName: string
  fromEmail: string
  to: string[]
  subject: string
  snippet: string
  sentAt: string
  body: string
  attachments: MailboxAttachmentView[]
  unread: boolean
}

export interface MailboxThreadView {
  id: string
  subject: string
  snippet: string
  correspondentName: string
  correspondentEmail: string
  lastMessageAt: string
  unread: boolean
  starred: boolean
  important: boolean
  hasAttachment: boolean
  messages: MailboxMessageView[]
}

export interface MailboxView {
  status: MailboxStatus
  emailAddress: string | null
  threads: MailboxThreadView[]
}

const DEFAULT_LIMIT = 25
const MAX_LIMIT = 50

/** Gmail search syntax, so the folder notion matches exactly what the candidate sees in Gmail. */
const FOLDER_QUERIES: Record<MailboxFolder, string> = {
  [MailboxFolder.Inbox]: 'in:inbox',
  [MailboxFolder.Sent]: 'in:sent',
  [MailboxFolder.Starred]: 'is:starred',
  [MailboxFolder.All]: '',
}

function addressOnly(raw: string): string {
  const match = raw.match(/<([^>]+)>/)
  return (match ? match[1] : raw).trim().toLowerCase()
}

function nameOnly(raw: string): string {
  const match = raw.match(/^\s*(.*?)\s*<[^>]+>\s*$/)
  return match ? match[1].replace(/^"|"$/g, '').trim() : ''
}

function toMessageView(message: GmailMessage, selfEmail: string): MailboxMessageView {
  const isSent = message.labelIds.includes('SENT') || message.fromEmail === selfEmail
  return {
    id: message.id,
    direction: isSent ? MailboxDirection.Sent : MailboxDirection.Received,
    fromName: message.fromName,
    fromEmail: message.fromEmail,
    to: message.to,
    subject: message.subject,
    snippet: message.snippet,
    sentAt: (Number.isNaN(message.date.getTime()) ? new Date() : message.date).toISOString(),
    body: message.bodyText,
    attachments: message.attachments,
    unread: message.labelIds.includes('UNREAD'),
  }
}

/**
 * The recruiter's identity for the thread: the first participant who is not the candidate,
 * newest message first. A thread with no reply yet falls back to whom the candidate wrote to.
 */
function correspondentOf(
  messages: GmailMessage[],
  selfEmail: string,
): { name: string; email: string } {
  for (const message of [...messages].reverse()) {
    if (message.fromEmail && message.fromEmail !== selfEmail) {
      return { name: message.fromName || message.fromEmail, email: message.fromEmail }
    }
    const recipient = message.to.find((raw) => addressOnly(raw) !== selfEmail)
    if (recipient) {
      const email = addressOnly(recipient)
      return { name: nameOnly(recipient) || email, email }
    }
  }
  return { name: selfEmail, email: selfEmail }
}

function toThreadView(thread: GmailThread, selfEmail: string): MailboxThreadView {
  const messages = thread.messages.map((message) => toMessageView(message, selfEmail))
  const last = messages[messages.length - 1]
  const correspondent = correspondentOf(thread.messages, selfEmail)

  return {
    id: thread.id,
    subject: thread.messages[0]?.subject || '(sans objet)',
    snippet: last?.snippet ?? '',
    correspondentName: correspondent.name,
    correspondentEmail: correspondent.email,
    lastMessageAt: last?.sentAt ?? new Date().toISOString(),
    unread: messages.some((message) => message.unread),
    starred: thread.messages.some((message) => message.labelIds.includes('STARRED')),
    important: thread.messages.some((message) => message.labelIds.includes('IMPORTANT')),
    hasAttachment: messages.some((message) => message.attachments.length > 0),
    messages,
  }
}

/**
 * Read the candidate's exchanges for one folder. A missing or revoked mailbox is a status, not
 * an error, so the UI always has something to render; a transient Gmail failure drops the
 * offending thread rather than failing the whole view.
 */
export async function getMyMailbox(
  ctx: Context,
  args: { folder?: MailboxFolder | null; limit?: number | null },
): Promise<MailboxView> {
  const access = await getGoogleMailboxAccess(ctx)

  if (access.status === 'NOT_CONNECTED') {
    return { status: MailboxStatus.NotConnected, emailAddress: null, threads: [] }
  }
  if (access.status === 'NEEDS_RECONNECT') {
    return { status: MailboxStatus.NeedsReconnect, emailAddress: access.emailAddress, threads: [] }
  }

  const folder = args.folder ?? MailboxFolder.Inbox
  const limit = Math.min(Math.max(args.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT)
  const selfEmail = access.emailAddress.toLowerCase()

  let threadIds: string[]
  try {
    threadIds = await listThreadIds(access.accessToken, FOLDER_QUERIES[folder], limit)
  } catch (error) {
    if (error instanceof GmailAuthError) {
      return { status: MailboxStatus.NeedsReconnect, emailAddress: access.emailAddress, threads: [] }
    }
    throw error
  }

  const settled = await Promise.allSettled(
    threadIds.map((id) => getThread(access.accessToken, id)),
  )

  // A revoked grant surfaces on the per-thread calls too — report it rather than an empty inbox.
  if (settled.some((result) => result.status === 'rejected' && result.reason instanceof GmailAuthError)) {
    return { status: MailboxStatus.NeedsReconnect, emailAddress: access.emailAddress, threads: [] }
  }

  const threads = settled
    .filter(
      (result): result is PromiseFulfilledResult<GmailThread> => result.status === 'fulfilled',
    )
    .map((result) => toThreadView(result.value, selfEmail))
    .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt))

  return { status: MailboxStatus.Connected, emailAddress: access.emailAddress, threads }
}
