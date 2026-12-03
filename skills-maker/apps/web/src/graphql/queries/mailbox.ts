import { graphql } from '@/gql'

export const MY_MAILBOX_QUERY = graphql(`
  query MyMailbox($folder: MailboxFolder, $limit: Int) {
    myMailbox(folder: $folder, limit: $limit) {
      status
      emailAddress
      threads {
        id
        subject
        snippet
        correspondentName
        correspondentEmail
        lastMessageAt
        unread
        starred
        important
        hasAttachment
        messages {
          id
          direction
          fromName
          fromEmail
          to
          subject
          snippet
          sentAt
          body
          unread
          attachments {
            filename
            mimeType
            sizeBytes
          }
        }
      }
    }
  }
`)
