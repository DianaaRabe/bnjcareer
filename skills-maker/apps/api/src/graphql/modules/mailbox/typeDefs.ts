import gql from 'graphql-tag'

export const mailboxTypeDefs = gql`
  "Which part of the connected mailbox to read."
  enum MailboxFolder {
    INBOX
    SENT
    STARRED
    ALL
  }

  "Whether the candidate wrote the message or received it."
  enum MailboxDirection {
    SENT
    RECEIVED
  }

  "Why the mailbox cannot be read, when it cannot."
  enum MailboxStatus {
    CONNECTED
    NOT_CONNECTED
    "Credentials expired or were revoked — the candidate must authorise the mailbox again."
    NEEDS_RECONNECT
  }

  "Attachment metadata only — the bytes are never read or proxied by the API."
  type MailboxAttachment {
    filename: String!
    mimeType: String!
    sizeBytes: Int!
  }

  type MailboxMessage {
    id: ID!
    direction: MailboxDirection!
    fromName: String!
    fromEmail: String!
    to: [String!]!
    subject: String!
    snippet: String!
    "ISO 8601 timestamp of the message."
    sentAt: String!
    "Plain-text rendering of the message body."
    body: String!
    attachments: [MailboxAttachment!]!
    unread: Boolean!
  }

  type MailboxThread {
    id: ID!
    subject: String!
    snippet: String!
    "The other party in the exchange — the recruiter, from the candidate's point of view."
    correspondentName: String!
    correspondentEmail: String!
    "ISO 8601 timestamp of the most recent message in the thread."
    lastMessageAt: String!
    unread: Boolean!
    starred: Boolean!
    important: Boolean!
    hasAttachment: Boolean!
    messages: [MailboxMessage!]!
  }

  "The candidate's mailbox as Skills Maker sees it. Never errors on a missing connection."
  type Mailbox {
    status: MailboxStatus!
    "Address of the connected mailbox, or null when none is connected."
    emailAddress: String
    threads: [MailboxThread!]!
  }

  type Query {
    "The signed-in candidate's own exchanges, read live from their connected mailbox."
    myMailbox(folder: MailboxFolder, limit: Int): Mailbox!
  }
`
