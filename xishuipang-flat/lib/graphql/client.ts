import { ApolloClient, InMemoryCache, HttpLink, ApolloLink, type NormalizedCacheObject } from '@apollo/client'
import { setContext } from '@apollo/client/link/context'
import { catalogDisk } from './snapshot'
import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

const DEV_URL = Platform.OS === 'android' ? 'http://10.0.2.2:4000/graphql' : 'http://localhost:4000/graphql'

const configured = process.env.EXPO_PUBLIC_GRAPHQL_URL?.trim()
export const API_URL =
  configured &&
  (/^https:\/\/[^@\s?#]+\/graphql$/.test(configured) ||
    (__DEV__ && /^http:\/\/[^@\s?#]+\/graphql$/.test(configured)))
    ? configured
    : __DEV__ && !configured
      ? DEV_URL
      : ''

export const accountsEnabled = process.env.EXPO_PUBLIC_ACCOUNTS === 'true' && API_URL.startsWith('https://')
export const TOKEN_KEY = 'xsp_auth_token:' + API_URL
const CACHE_KEY = 'xsp_apollo_cache:' + API_URL

let cachedToken: string | null = null

// Preview sessions end with the JS process. Never put bearer tokens in the
// exported reader profile, persisted Apollo cache or unencrypted AsyncStorage.
export async function loadStoredToken() {
  return cachedToken
}

export async function setAuthToken(token: string | null) {
  cachedToken = token
}

const httpLink = new HttpLink({
  uri: API_URL,
  fetch: async (uri, options) => {
    if (!API_URL) throw Error('未配置期刊服务')
    const controller = new AbortController()
    const abort = () => controller.abort()
    const catalog =
      typeof options?.body === 'string' && /"operationName"\s*:\s*"GetVolumes"/.test(options.body)
    const timer = setTimeout(abort, catalog ? 45000 : 15000)
    if (options?.signal?.aborted) abort()
    else options?.signal?.addEventListener('abort', abort)
    try {
      return await fetch(uri, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timer)
      options?.signal?.removeEventListener('abort', abort)
    }
  },
})

const authLink = setContext(async (_operation, { headers }) => {
  const token = accountsEnabled ? cachedToken : null
  return {
    headers: {
      ...(headers || {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  }
})

const cache = new InMemoryCache()
const disk = catalogDisk(CACHE_KEY, AsyncStorage, () => cache.extract())
export const cacheReady = disk
  .restore()
  .then((snapshot) => {
    if (snapshot) cache.restore(snapshot)
  })
  .catch(() => console.warn('无法恢复期刊缓存，将重新读取。'))
const publicQueries = new Set([
  'GetVolumes',
  'GetVolume',
  'GetArticle',
  'GetArticlesByVolume',
  'GetAudioEpisodes',
])
const fetched = new Map<number, number>()
export function recordingsFresh(volume: number) {
  return Date.now() - (fetched.get(volume) || 0) < 10 * 60 * 1000
}
export function invalidateRecordings() {
  fetched.clear()
}
const freshness = new ApolloLink((operation, forward) =>
  forward(operation).map((result) => {
    if (
      operation.operationName === 'GetAudioEpisodes' &&
      !result.errors?.length &&
      result.data?.audioEpisodes
    )
      fetched.set(operation.variables.volume, Date.now())
    if (!result.errors?.length && result.data && publicQueries.has(operation.operationName)) disk.schedule()
    return result
  }),
)

export const apolloClient: ApolloClient<NormalizedCacheObject> = new ApolloClient({
  link: ApolloLink.from([authLink, freshness, httpLink]),
  cache,
  defaultOptions: {
    // 缓存命中就直接用，不打网络 — 文章/期刊这些内容变化极少
    // 想强制刷新的 query 在 useQuery 里显式传 fetchPolicy: 'network-only'
    watchQuery: { fetchPolicy: 'cache-first' },
    query: { fetchPolicy: 'cache-first' },
  },
})

export async function clearAuthAndCache() {
  invalidateRecordings()
  await setAuthToken(null)
  await disk.clear()
  await apolloClient.clearStore()
}
