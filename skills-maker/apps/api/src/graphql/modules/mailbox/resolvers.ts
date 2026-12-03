import type { QueryResolvers } from '@gql/resolvers-types.js'
import { getMyMailbox } from './mailboxService.js'

const myMailbox: QueryResolvers['myMailbox'] = (_parent, args, ctx) =>
  getMyMailbox(ctx, { folder: args.folder, limit: args.limit })

export const mailboxResolvers = {
  Query: {
    myMailbox,
  },
}
