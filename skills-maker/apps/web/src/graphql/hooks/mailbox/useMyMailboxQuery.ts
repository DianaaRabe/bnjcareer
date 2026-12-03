import { useQuery, type QueryHookOptions } from '@apollo/client'
import type { MyMailboxQuery, MyMailboxQueryVariables } from '@/gql/graphql'
import { MY_MAILBOX_QUERY } from '@/graphql/queries/mailbox'

export function useMyMailboxQuery(
  options?: QueryHookOptions<MyMailboxQuery, MyMailboxQueryVariables>,
) {
  return useQuery(MY_MAILBOX_QUERY, options)
}
