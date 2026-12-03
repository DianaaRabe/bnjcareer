import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { ROUTES } from '@/constants/routes'
import { MailboxFolder, MailboxStatus } from '@/gql/graphql'
import { useMyMailboxQuery } from '@/graphql/hooks/mailbox'
import './gmail.css'
import { toMailThread } from './fromMailbox'
import { CANDIDATE_IDENTITY, MOCK_THREADS, type MailMessage, type MailThread } from './mockThreads'

// ─────────────────────────────────────────────────────────────────────────────
// Gmail-faithful replica of the candidate's mailbox, reading their real exchanges through
// `myMailbox`. The mock fixtures stay behind an explicit demo switch: a candidate who has not
// connected their mailbox still gets a populated view to look at instead of a dead end.
//
// All copy here is deliberately literal French rather than react-intl: this view mirrors a
// third-party interface whose wording is itself untranslated, and the labels must match
// Gmail's exactly for the replica to read as authentic.
// ─────────────────────────────────────────────────────────────────────────────

const Icon = ({ name, filled, className }: { name: string; filled?: boolean; className?: string }) => (
  <span className={`msym${filled ? ' msym-fill' : ''}${className ? ` ${className}` : ''}`}>{name}</span>
)

const initialsOf = (value: string) => {
  const letter = value.replace(/[^a-zA-ZÀ-ÿ]/g, '').charAt(0)
  return (letter || value.charAt(0)).toUpperCase()
}

/* ── Left navigation ──────────────────────────────────────────────────────── */

// `folder: null` marks a Gmail folder the API does not read (no scope for drafts, and snoozing
// is a client-side notion) — it renders Gmail's own empty state rather than a broken fetch.
const FOLDERS = [
  { id: 'inbox', label: 'Boîte de réception', icon: 'inbox', folder: MailboxFolder.Inbox },
  { id: 'starred', label: 'Messages suivis', icon: 'star', folder: MailboxFolder.Starred },
  { id: 'snoozed', label: 'En attente', icon: 'schedule', folder: null },
  { id: 'sent', label: 'Messages envoyés', icon: 'send', folder: MailboxFolder.Sent },
  { id: 'drafts', label: 'Brouillons', icon: 'draft', folder: null },
] as const

type FolderId = (typeof FOLDERS)[number]['id']

const MailboxSidebar = ({
  active,
  unreadCount,
  onSelect,
}: {
  active: string
  unreadCount: number
  onSelect: (id: FolderId) => void
}) => (
  <nav className="w-[256px] shrink-0 pr-2">
    <button
      type="button"
      className="mb-4 ml-2 flex h-14 cursor-pointer items-center gap-3 rounded-2xl border-0 pl-4 pr-6 text-sm font-medium text-[#001d35] transition-shadow hover:shadow-[0_1px_3px_0_rgba(60,64,67,0.3),0_4px_8px_3px_rgba(60,64,67,0.15)]"
      style={{ background: '#c2e7ff' }}
    >
      <Icon name="edit" className="!text-2xl" />
      Nouveau message
    </button>

    <ul className="m-0 list-none p-0">
      {FOLDERS.map((folder) => {
        const isActive = folder.id === active
        const count = folder.id === 'inbox' ? unreadCount : 0
        return (
          <li key={folder.id}>
            <button
              type="button"
              onClick={() => onSelect(folder.id)}
              className={`flex h-8 w-full cursor-pointer items-center gap-4 rounded-r-full border-0 pl-6 pr-4 text-left text-sm ${
                isActive ? 'font-bold text-[#001d35]' : 'font-normal text-[#202124] hover:bg-[#e8eaed]'
              }`}
              style={isActive ? { background: '#d3e3fd' } : { background: 'transparent' }}
            >
              <Icon name={folder.icon} filled={isActive} />
              <span className="flex-1 truncate">{folder.label}</span>
              {count > 0 && <span className="text-xs font-bold">{count}</span>}
            </button>
          </li>
        )
      })}
      <li>
        <button
          type="button"
          className="flex h-8 w-full cursor-pointer items-center gap-4 rounded-r-full border-0 bg-transparent pl-6 pr-4 text-left text-sm text-[#202124] hover:bg-[#e8eaed]"
        >
          <Icon name="expand_more" />
          <span className="flex-1">Plus</span>
        </button>
      </li>
    </ul>

    <div className="mt-5 border-t border-[#e0e0e0] pt-3">
      <p className="m-0 px-6 pb-1 text-xs font-medium text-[#5f6368]">Libellés</p>
      {[
        { label: 'Candidatures', color: '#1a73e8' },
        { label: 'Entretiens', color: '#137333' },
        { label: 'Refus', color: '#c5221f' },
      ].map((label) => (
        <button
          key={label.label}
          type="button"
          className="flex h-8 w-full cursor-pointer items-center gap-4 rounded-r-full border-0 bg-transparent pl-6 pr-4 text-left text-sm text-[#202124] hover:bg-[#e8eaed]"
        >
          <span className="size-3.5 shrink-0 rounded-sm" style={{ background: label.color }} />
          <span className="flex-1 truncate">{label.label}</span>
        </button>
      ))}
    </div>
  </nav>
)

/* ── Thread list ──────────────────────────────────────────────────────────── */

const ThreadRow = ({ thread, onOpen }: { thread: MailThread; onOpen: () => void }) => {
  const [starred, setStarred] = useState(thread.starred)
  const replies = thread.messages.length

  return (
    <div
      onClick={onOpen}
      className={`g-row relative flex h-10 cursor-pointer items-center gap-1 border-b border-[#f1f3f4] pr-4 ${
        thread.unread ? 'bg-white font-bold' : 'bg-[#f8fafd] font-normal'
      }`}
    >
      <span className="g-icon-btn !size-10 shrink-0" onClick={(event) => event.stopPropagation()}>
        <Icon name="check_box_outline_blank" />
      </span>
      <span
        className="g-icon-btn !size-8 shrink-0"
        onClick={(event) => {
          event.stopPropagation()
          setStarred((value) => !value)
        }}
      >
        <Icon name="star" filled={starred} className={starred ? '!text-[#f4b400]' : ''} />
      </span>
      <span className="g-icon-btn !size-8 shrink-0" onClick={(event) => event.stopPropagation()}>
        <Icon
          name="label_important"
          filled={thread.important}
          className={thread.important ? '!text-[#f4b400]' : ''}
        />
      </span>

      <span className="w-[200px] shrink-0 truncate pl-1 text-sm text-[#202124]">
        {thread.correspondent}
        {replies > 1 && <span className="ml-1.5 font-normal text-[#5f6368]">{replies}</span>}
      </span>

      <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
        {thread.label && (
          <span
            className="shrink-0 rounded-[4px] px-1.5 py-px text-xs font-medium"
            style={{ background: thread.label.bg, color: thread.label.fg }}
          >
            {thread.label.text}
          </span>
        )}
        <span className="truncate text-[#202124]">{thread.subject}</span>
        <span className="truncate font-normal text-[#5f6368]">– {thread.snippet}</span>
      </span>

      {thread.messages.some((message) => message.attachment) && (
        <Icon name="attach_file" className="shrink-0 !text-base !text-[#5f6368]" />
      )}

      <span className="g-row-date w-[70px] shrink-0 text-right text-xs text-[#202124]">
        {thread.dateLabel}
      </span>
      <span className="g-row-actions shrink-0 items-center" onClick={(event) => event.stopPropagation()}>
        {['archive', 'delete', 'mark_email_unread', 'schedule'].map((name) => (
          <span key={name} className="g-icon-btn !size-8">
            <Icon name={name} />
          </span>
        ))}
      </span>
    </div>
  )
}

const MailboxToolbar = ({
  count,
  busy,
  onRefresh,
}: {
  count: number
  busy: boolean
  onRefresh: () => void
}) => (
  <div className="flex h-12 shrink-0 items-center gap-1 pl-2 pr-4">
    <span className="g-icon-btn">
      <Icon name="check_box_outline_blank" />
    </span>
    <span className="g-icon-btn !size-6 !text-[#5f6368]">
      <Icon name="arrow_drop_down" className="!text-lg" />
    </span>
    <button
      type="button"
      className="g-icon-btn ml-1"
      onClick={onRefresh}
      disabled={busy}
      aria-label="Actualiser"
    >
      <Icon name="refresh" className={busy ? 'animate-spin' : ''} />
    </button>
    <span className="g-icon-btn">
      <Icon name="more_vert" />
    </span>
    <div className="ml-auto flex items-center gap-1">
      <span className="text-xs text-[#5f6368]">1–{count} sur {count}</span>
      <span className="g-icon-btn opacity-40">
        <Icon name="chevron_left" />
      </span>
      <span className="g-icon-btn opacity-40">
        <Icon name="chevron_right" />
      </span>
    </div>
  </div>
)

/* ── Reading pane ─────────────────────────────────────────────────────────── */

const MessageBlock = ({ message, expanded }: { message: MailMessage; expanded: boolean }) => {
  const [open, setOpen] = useState(expanded)

  return (
    <div className="border-b border-[#f1f3f4] py-4 last:border-b-0">
      <div className="flex cursor-pointer items-start gap-4" onClick={() => setOpen((value) => !value)}>
        <span
          className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-base font-medium text-white"
          style={{ background: message.direction === 'SENT' ? '#5f6368' : '#1a73e8' }}
        >
          {initialsOf(message.authorName)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-bold text-[#202124]">{message.authorName}</span>
            <span className="truncate text-xs text-[#5f6368]">&lt;{message.authorEmail}&gt;</span>
            <span className="ml-auto shrink-0 text-xs text-[#5f6368]">
              {message.dateLabel}, {message.timeLabel}
            </span>
          </div>
          <p className="m-0 text-xs text-[#5f6368]">À : {message.toLabel}</p>
          {!open && <p className="m-0 mt-1 truncate text-sm text-[#5f6368]">{message.body[1] ?? message.body[0]}</p>}
        </div>
      </div>

      {open && (
        <div className="pl-14 pt-4">
          {message.body.map((paragraph, index) => (
            <p
              key={index}
              className="m-0 mb-4 whitespace-pre-line text-sm leading-[1.6] text-[#202124] last:mb-0"
            >
              {paragraph}
            </p>
          ))}

          {message.attachment && (
            <div className="mt-6">
              <p className="m-0 mb-2 text-xs text-[#5f6368]">1 pièce jointe</p>
              <div className="inline-flex w-[232px] cursor-pointer flex-col overflow-hidden rounded-lg border border-[#dadce0] hover:shadow-[0_1px_3px_0_rgba(60,64,67,0.3)]">
                <div className="flex h-[88px] items-center justify-center bg-[#f8f9fa]">
                  <Icon name="picture_as_pdf" className="!text-5xl !text-[#d93025]" />
                </div>
                <div className="flex items-center gap-2 border-t border-[#dadce0] px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-xs font-medium text-[#202124]">{message.attachment.name}</p>
                    <p className="m-0 text-xs text-[#5f6368]">{message.attachment.sizeLabel}</p>
                  </div>
                  <Icon name="download" className="!text-base !text-[#5f6368]" />
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex gap-3">
            {[
              { label: 'Répondre', icon: 'reply' },
              { label: 'Transférer', icon: 'forward' },
            ].map((action) => (
              <button
                key={action.label}
                type="button"
                className="flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[#dadce0] bg-white px-4 text-sm font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
              >
                <Icon name={action.icon} className="!text-base" />
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const ThreadView = ({ thread, onClose }: { thread: MailThread; onClose: () => void }) => (
  <div className="flex min-h-0 flex-1 flex-col">
    <div className="flex h-12 shrink-0 items-center gap-1 pl-2 pr-4">
      <button type="button" className="g-icon-btn" onClick={onClose} aria-label="Retour">
        <Icon name="arrow_back" />
      </button>
      {['archive', 'report', 'delete', 'mark_email_unread', 'schedule', 'add_task', 'drive_file_move', 'more_vert'].map(
        (name) => (
          <span key={name} className="g-icon-btn">
            <Icon name={name} />
          </span>
        ),
      )}
    </div>

    <div className="g-scroll min-h-0 flex-1 overflow-y-auto px-8 pb-10">
      <div className="flex items-start gap-3 py-5">
        <h1 className="m-0 flex-1 text-[22px] font-normal leading-8 text-[#202124]">
          {thread.subject}
          <span className="ml-3 align-middle text-xs text-[#5f6368]">Boîte de réception</span>
        </h1>
        <span className="g-icon-btn">
          <Icon name="print" />
        </span>
        <span className="g-icon-btn">
          <Icon name="open_in_new" />
        </span>
      </div>

      {thread.messages.map((message, index) => (
        <MessageBlock key={message.id} message={message} expanded={index === thread.messages.length - 1} />
      ))}
    </div>
  </div>
)

/* ── Empty / disconnected states ──────────────────────────────────────────── */

const MailboxNotice = ({
  icon,
  title,
  description,
  action,
  onDemo,
}: {
  icon: string
  title: string
  description: string
  action?: { label: string; to: string }
  onDemo?: () => void
}) => (
  <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
    <Icon name={icon} className="!text-6xl !text-[#dadce0]" />
    <p className="m-0 text-base text-[#202124]">{title}</p>
    <p className="m-0 max-w-[460px] text-sm text-[#5f6368]">{description}</p>
    <div className="mt-2 flex items-center gap-3">
      {action && (
        <Link
          to={action.to}
          className="flex h-9 items-center rounded-full bg-[#0b57d0] px-5 text-sm font-medium text-white no-underline hover:bg-[#0842a0]"
        >
          {action.label}
        </Link>
      )}
      {onDemo && (
        <button
          type="button"
          onClick={onDemo}
          className="h-9 cursor-pointer rounded-full border border-[#dadce0] bg-white px-5 text-sm font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
        >
          Voir un aperçu de démonstration
        </button>
      )}
    </div>
  </div>
)

/* ── Page ─────────────────────────────────────────────────────────────────── */

export const Messages = () => {
  const [folderId, setFolderId] = useState<FolderId>('inbox')
  const [openThreadId, setOpenThreadId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [demo, setDemo] = useState(false)

  const gmailFolder = FOLDERS.find((entry) => entry.id === folderId)?.folder ?? null

  const { data, loading, error, refetch, networkStatus } = useMyMailboxQuery({
    variables: { folder: gmailFolder ?? MailboxFolder.Inbox, limit: 25 },
    // The mailbox is live state: show what is cached, then reconcile with the provider.
    fetchPolicy: 'cache-and-network',
    notifyOnNetworkStatusChange: true,
    skip: demo || !gmailFolder,
  })

  const mailbox = data?.myMailbox ?? null
  const status = demo ? MailboxStatus.Connected : mailbox?.status
  const mailboxAddress = demo ? CANDIDATE_IDENTITY.email : (mailbox?.emailAddress ?? null)

  const allThreads = useMemo<MailThread[]>(() => {
    if (demo) {
      if (folderId === 'starred') return MOCK_THREADS.filter((thread) => thread.starred)
      if (folderId === 'inbox') {
        return MOCK_THREADS.filter((thread) =>
          thread.messages.some((message) => message.direction === 'RECEIVED'),
        )
      }
      return folderId === 'sent' ? MOCK_THREADS : []
    }
    return (mailbox?.threads ?? []).map(toMailThread)
  }, [demo, folderId, mailbox])

  const threads = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return allThreads
    return allThreads.filter((thread) =>
      `${thread.correspondent} ${thread.subject} ${thread.snippet}`.toLowerCase().includes(needle),
    )
  }, [allThreads, query])

  const unreadCount = allThreads.filter((thread) => thread.unread).length
  const openThread = threads.find((thread) => thread.id === openThreadId) ?? null
  // networkStatus 4 is Apollo's refetch — the toolbar spinner should only reflect a manual one.
  const refreshing = loading || networkStatus === 4

  return (
    // Negative margins cancel AppShell's <main> padding so the replica is full-bleed, as Gmail is.
    <div className="gmail-ui -mx-4 -my-6 flex h-screen flex-col sm:-mx-6 lg:-mx-10 lg:-my-8">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center gap-4 px-4">
        <span className="g-icon-btn">
          <Icon name="menu" className="!text-2xl" />
        </span>
        <div className="flex items-center gap-2 pr-6">
          <Icon name="mail" filled className="!text-[28px] !text-[#c5221f]" />
          <span className="text-[22px] text-[#5f6368]">Messages</span>
        </div>

        <div className="flex h-12 max-w-[720px] flex-1 items-center gap-2 rounded-lg bg-[#eaf1fb] px-3 focus-within:bg-white focus-within:shadow-[0_1px_1px_0_rgba(65,69,73,0.3),0_1px_3px_1px_rgba(65,69,73,0.15)]">
          <span className="g-icon-btn">
            <Icon name="search" />
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher dans les messages"
            className="h-full flex-1 border-0 bg-transparent text-base text-[#202124] outline-none placeholder:text-[#5f6368]"
          />
          <span className="g-icon-btn">
            <Icon name="tune" />
          </span>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <span className="g-icon-btn">
            <Icon name="help" />
          </span>
          <span className="g-icon-btn">
            <Icon name="settings" />
          </span>
          <span className="g-icon-btn">
            <Icon name="apps" />
          </span>
          <span
            className="ml-2 flex size-8 items-center justify-center rounded-full bg-[#1a73e8] text-sm font-medium text-white"
            title={mailboxAddress ?? undefined}
          >
            {initialsOf(mailboxAddress ?? CANDIDATE_IDENTITY.name)}
          </span>
        </div>
      </header>

      {demo && (
        <div className="mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-lg bg-[#fef7e0] px-3 py-2 text-xs text-[#5f4000]">
          <Icon name="info" className="!text-base" />
          <span className="flex-1">
            Aperçu de démonstration : ces conversations sont fictives. Connectez votre messagerie pour
            voir vos échanges réels.
          </span>
          <button
            type="button"
            onClick={() => {
              setDemo(false)
              setOpenThreadId(null)
            }}
            className="cursor-pointer border-0 bg-transparent text-xs font-medium text-[#0b57d0] underline"
          >
            Quitter l’aperçu
          </button>
        </div>
      )}

      {/* Body */}
      <div className="flex min-h-0 flex-1 gap-0 pb-2">
        <MailboxSidebar
          active={folderId}
          unreadCount={unreadCount}
          onSelect={(id) => {
            setFolderId(id)
            setOpenThreadId(null)
          }}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white">
          {openThread ? (
            <ThreadView thread={openThread} onClose={() => setOpenThreadId(null)} />
          ) : (
            <>
              <MailboxToolbar
                count={threads.length}
                busy={refreshing}
                onRefresh={() => {
                  if (!demo) void refetch()
                }}
              />
              <div className="g-scroll min-h-0 flex-1 overflow-y-auto">
                {status === MailboxStatus.NotConnected ? (
                  <MailboxNotice
                    icon="mark_email_unread"
                    title="Connectez votre boîte Gmail"
                    description="Skills Maker affichera ici vos candidatures envoyées et les réponses des recruteurs, lues directement dans votre messagerie. Rien n’est stocké sur la plateforme."
                    action={{ label: 'Connecter ma messagerie', to: `${ROUTES.candidate.profile}?section=emails` }}
                    onDemo={() => setDemo(true)}
                  />
                ) : status === MailboxStatus.NeedsReconnect ? (
                  <MailboxNotice
                    icon="lock"
                    title="L’accès à votre messagerie a expiré"
                    description={`L’autorisation donnée pour ${mailboxAddress ?? 'votre boîte'} n’est plus valable. Reconnectez-la pour retrouver vos échanges.`}
                    action={{ label: 'Reconnecter ma messagerie', to: `${ROUTES.candidate.profile}?section=emails` }}
                    onDemo={() => setDemo(true)}
                  />
                ) : error ? (
                  <MailboxNotice
                    icon="cloud_off"
                    title="Votre messagerie est momentanément injoignable"
                    description="Impossible de lire vos messages pour l’instant. Réessayez avec le bouton d’actualisation."
                    onDemo={() => setDemo(true)}
                  />
                ) : refreshing && threads.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-[#5f6368]">
                    Chargement de vos messages…
                  </div>
                ) : threads.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 text-[#5f6368]">
                    <Icon name="drafts" className="!text-6xl !text-[#dadce0]" />
                    <p className="m-0 text-sm">
                      {gmailFolder
                        ? 'Aucune conversation dans ce dossier.'
                        : 'Ce dossier n’est pas synchronisé avec Skills Maker.'}
                    </p>
                  </div>
                ) : (
                  threads.map((thread) => (
                    <ThreadRow key={thread.id} thread={thread} onOpen={() => setOpenThreadId(thread.id)} />
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default Messages
