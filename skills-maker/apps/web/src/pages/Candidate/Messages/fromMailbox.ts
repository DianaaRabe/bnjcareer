import { MailboxDirection, type MyMailboxQuery } from '@/gql/graphql'
import type { MailMessage, MailThread } from './mockThreads'

// Adapts the live `myMailbox` payload to the shapes the Gmail replica renders. Keeping the
// adapter separate means the view stays the single description of the UI, whether it is fed
// by the real mailbox or by the demo fixtures.

type QueryThread = NonNullable<MyMailboxQuery['myMailbox']>['threads'][number]
type QueryMessage = QueryThread['messages'][number]

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

const timeLabelOf = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

/** Gmail's list convention: a time for today, a day + month this year, a full date before that. */
function listDateLabel(date: Date): string {
  const now = new Date()
  if (date.toDateString() === now.toDateString()) return timeLabelOf(date)
  if (date.getFullYear() === now.getFullYear()) return `${date.getDate()} ${MONTHS[date.getMonth()]}`
  return `${date.getDate()}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
}

const fullDateLabel = (date: Date) => `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`

function sizeLabelOf(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} Ko`
  return `${bytes} o`
}

/** Quoted history ("> …", "Le … a écrit :") is what Gmail folds away; drop it from the body. */
function stripQuotedReply(body: string): string {
  const cut = body.search(/\n\s*(?:>|Le .{0,80}a écrit\s*:|On .{0,80}wrote:|-{2,}\s*Message)/)
  return (cut > 0 ? body.slice(0, cut) : body).trim()
}

const paragraphsOf = (body: string): string[] => {
  const blocks = stripQuotedReply(body)
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
  return blocks.length > 0 ? blocks : ['(message vide)']
}

function toMailMessage(message: QueryMessage): MailMessage {
  const date = new Date(message.sentAt)
  const attachment = message.attachments[0]

  return {
    id: message.id,
    direction: message.direction === MailboxDirection.Sent ? 'SENT' : 'RECEIVED',
    authorName: message.fromName || message.fromEmail,
    authorEmail: message.fromEmail,
    toLabel: message.to.join(', ') || '—',
    dateLabel: fullDateLabel(date),
    timeLabel: timeLabelOf(date),
    body: paragraphsOf(message.body),
    attachment: attachment
      ? { name: attachment.filename, sizeLabel: sizeLabelOf(attachment.sizeBytes) }
      : undefined,
  }
}

export function toMailThread(thread: QueryThread): MailThread {
  return {
    id: thread.id,
    correspondent: thread.correspondentName || thread.correspondentEmail,
    subject: thread.subject,
    snippet: thread.snippet,
    dateLabel: listDateLabel(new Date(thread.lastMessageAt)),
    unread: thread.unread,
    starred: thread.starred,
    important: thread.important,
    avatarColor: '#1a73e8',
    messages: thread.messages.map(toMailMessage),
  }
}
