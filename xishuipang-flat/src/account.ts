import { create } from 'zustand'
import { type DocumentNode } from 'graphql'
import { accountsEnabled, apolloClient, setAuthToken } from '../lib/graphql/client'
import { ME, LOGIN_WITH_EMAIL, LOGIN_WITH_GOOGLE, LOGIN_WITH_FACEBOOK, REQUEST_EMAIL_CODE } from '../lib/graphql'
import type { User } from '../lib/store'

type Method = User['provider']
type AuthPayload = { user: User; token: string }
const operations: Record<Method, [DocumentNode, string]> = {
  GOOGLE: [LOGIN_WITH_GOOGLE, 'loginWithGoogle'],
  FACEBOOK: [LOGIN_WITH_FACEBOOK, 'loginWithFacebook'],
  EMAIL: [LOGIN_WITH_EMAIL, 'loginWithEmail'],
}
export const useAccount = create<{ user: User | null }>(() => ({ user: null }))

// Never persist an authentication mutation result to the magazine cache.
async function mutate<T>(mutation: DocumentNode, variables: Record<string, string>) {
  if (!accountsEnabled) throw Error('Accounts disabled')
  const { data } = await apolloClient.mutate<T>({ mutation, variables, fetchPolicy: 'no-cache' })
  if (!data) throw Error('No account response')
  return data
}

export async function sendCode(email: string) {
  const data = await mutate<{ requestEmailCode: boolean }>(REQUEST_EMAIL_CODE, { email })
  if (!data.requestEmailCode) throw Error('Not sent')
}

let revision = 0
export async function signIn(provider: Method, variables: Record<string, string>) {
  const current = ++revision
  const [mutation, name] = operations[provider]
  const data = await mutate<Record<string, AuthPayload>>(mutation, variables)
  const payload = data[name]
  if (!payload?.token || !payload.user?.id || payload.user.provider !== provider || current !== revision)
    throw Error('Invalid session')
  await setAuthToken(payload.token)
  useAccount.setState({ user: payload.user })
}

export function signOut() {
  ++revision
  void setAuthToken(null)
  useAccount.setState({ user: null })
}

export async function checkSession() {
  if (!accountsEnabled || !useAccount.getState().user) return
  const current = revision
  try {
    const { data } = await apolloClient.query<{ me: User | null }>({
      query: ME, fetchPolicy: 'no-cache', context: { queryDeduplication: false },
    })
    if (current !== revision) return
    if (!data.me) signOut()
    else useAccount.setState({ user: data.me })
  } catch {
    // A network failure alone doesn't mean the session was revoked.
  }
}
