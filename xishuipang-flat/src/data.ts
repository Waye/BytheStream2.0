import { useQuery } from '@apollo/client'
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  GET_VOLUMES,
  GET_ARTICLE,
  GET_ARTICLES_BY_VOLUME,
  GET_AUDIO_EPISODES,
  SEARCH_ARTICLES,
} from '../lib/graphql'
import { API_URL, invalidateRecordings, recordingsFresh } from '../lib/graphql/client'
import { ContentItem } from '../lib/store'
import { itemFor } from '../lib/scripture/catalog'
import { issues } from './generated/issues'
import { art } from './generated/art'
import bundled from './generated/volumes.json'
import { welcomeDoc, hant, timings } from './generated/edition.json'
import { usePrefs } from './personal/state'

export type Issue = { id: number; subtitle: string | null; count: number; coverImage: string | null }
export const mediaLength: Record<string, number> = timings || {}
export type Item = ContentItem & { durationSeconds?: number; date?: string; ref?: string }
type Raw = Omit<Item, 'volume'> & { volume: number | string }
const mapping: Record<string, string> = hant
export const traditional = (t: string) => t.replace(/[\u3400-\u9fff]/g, (ch) => mapping[ch] || ch)
export const imageTag = (line: string) =>
  line.trim().match(/^<([^,>]+\.(?:jpg|jpeg|png|gif|webp))\s*(?:,\s*([^>]*))?>/i)
export function photo(volume: number, file?: string | null) {
  if (!file || !volume || file.split('/').some((x) => !x || x === '..' || x === '.')) return
  return (
    art[volume + '-' + file] || {
      uri:
        'https://cdn.jsdelivr.net/gh/CGCToronto/ByTheStreamWebsite@master/public/content/volume_' +
        volume +
        '/images/' +
        file.split('/').map(encodeURIComponent).join('/'),
    }
  )
}
export function normalize(raw: Raw): Item {
  const volume = +raw.volume,
    slug = raw.slug || raw.id.split(':').pop()!,
    content = raw.content?.slice()
  const a = {
    ...raw,
    id: volume + ':' + slug.replace(/_t$/, '_s'),
    volume,
    slug,
    content,
    title: raw.title || slug,
    author: raw.author || '',
    category: (raw.category || '未分类').trim(),
    mins: raw.mins || Math.max(1, Math.ceil((content?.length || 0) / 4)),
    firstImage: raw.firstImage || content?.map(imageTag).find(Boolean)?.[1] || null,
  }
  if (
    (/_prayer_|_questions?_/.test(slug) &&
      /^(我们|亲爱|慈爱|主啊|全能|[2２][.、．])|[！!，。？]$/.test(a.author)) ||
    slug.includes('_invitation_')
  ) {
    if (a.author && a.author !== '佚名') content?.unshift(a.author)
    if (!slug.includes('_prayer_')) {
      if (a.title !== a.category) content?.unshift(a.title)
      a.title = a.category
    }
    a.author = ''
  } else if (a.category.includes('封面') && a.author.length > 24) {
    content?.unshift(a.author)
    a.author = a.title
    a.title = a.category
  }
  return a
}
const empty: Item[] = []
const localCache = new Map<number, Item[]>()
function local(v: number) {
  if (!issues[v]) return empty
  if (!localCache.has(v)) localCache.set(v, (issues[v]() as Raw[]).map(normalize))
  return localCache.get(v)!
}
export const welcome: Item = {
  id: 'welcome',
  title: welcomeDoc.title,
  category: welcomeDoc.topic,
  author: welcomeDoc.author,
  volume: 85,
  mins: 1,
  content: welcomeDoc.body,
}
const known = new Map<string, Item>([['welcome', welcome]])
function remember(rows: Item[]) {
  for (const row of rows) known.set(row.id, row)
  return rows
}
export function resolve(id: string): Item {
  const v = Number(id.split(':')[0]) || 0
  return (
    itemFor(id) ||
    known.get(id) ||
    local(v).find((t) => t.id === id) || {
      id,
      volume: v,
      title: v ? '第 ' + v + ' 期 · ' + id.split(':')[1] : id,
      mins: 0,
      author: '溪水旁',
    }
  )
}
export const recordings = [welcome, resolve('85:11_li_s')]
function useOffline() {
  return usePrefs((s) => s.preferOffline) || !API_URL
}
// Keep one observable query alive while moving between the reader's tabs.
export const CatalogContext = createContext<ReturnType<typeof useCatalogSource> | null>(null)
export function useCatalog() {
  const context = useContext(CatalogContext)
  if (!context) throw new Error('Missing catalog provider')
  return context
}
export function useCatalogSource() {
  const skip = useOffline()
  const { data, previousData, error, loading, refetch } = useQuery<{ volumes: Issue[] }>(GET_VOLUMES, {
    variables: { offset: 0, limit: 200 },
    fetchPolicy: 'cache-and-network',
    skip,
    notifyOnNetworkStatusChange: true,
  })
  const attempts = useRef(0)
  useEffect(() => {
    if (skip || (data && !error)) attempts.current = 0
    if (skip || loading || !error?.networkError) return
    const delay = [2000, 5000, 10000, 20000, 40000][attempts.current]
    if (!delay) return
    const timer = setTimeout(() => {
      attempts.current++
      void refetch().catch(() => {})
    }, delay)
    return () => clearTimeout(timer)
  }, [skip, error, loading, data, refetch])
  const source = data ?? previousData
  const list = useMemo(
    () =>
      skip
        ? []
        : source?.volumes
            ?.filter((i) => i.id > 0)
            .map((i) => {
              const original = bundled.find((v) => v.id === i.id)
              return {
                ...i,
                subtitle: i.subtitle || original?.subtitle || '',
                coverImage: i.coverImage || original?.coverImage || null,
              }
            })
            .sort((a, b) => b.id - a.id) || [],
    [source, skip],
  )
  const [revision, update] = useState(0)
  return useMemo(
    () => ({
      revision,
      volumes: list.length ? list : bundled,
      status: skip
        ? '随包原刊'
        : loading
          ? '正在更新'
          : error
            ? list.length
              ? '上次缓存'
              : '网络不可用 · 随包原刊'
            : list.length
              ? 'GraphQL 已连接'
              : '随包原刊',
      reload: () => {
        attempts.current = 0
        if (!skip && !loading) {
          invalidateRecordings()
          update((n) => n + 1)
          void refetch().catch(() => {})
        }
      },
    }),
    [revision, list, skip, loading, error, refetch],
  )
}
export function useIssue(volume: number) {
  const skip = useOffline() || !volume,
    trad = usePrefs((s) => s.trad)
  const q = useQuery<{ articlesByVolume: Raw[] }>(GET_ARTICLES_BY_VOLUME, {
    variables: { volume, character: trad ? 'traditional' : 'simplified' },
    skip,
  })
  const fallback = useQuery<{ articlesByVolume: Raw[] }>(GET_ARTICLES_BY_VOLUME, {
    variables: { volume, character: 'simplified' },
    skip: skip || !trad || q.loading || !!q.data?.articlesByVolume.length,
  })
  const rows = skip
    ? undefined
    : q.data?.articlesByVolume.length
      ? q.data.articlesByVolume
      : fallback.data?.articlesByVolume
  const items = useMemo(
    () =>
      remember(
        rows?.length
          ? rows.map(normalize).sort((a, b) => {
              const order = (t: Item) => parseInt(t.slug || '', 10) || Number.MAX_SAFE_INTEGER
              return order(a) - order(b)
            })
          : local(volume),
      ),
    [rows, volume],
  )
  return { items, loading: q.loading || fallback.loading, error: q.error || fallback.error }
}
export function useRecordings(volume: number) {
  const skip = useOffline() || !volume
  const { revision } = useCatalog()
  const policy = useMemo(
    () => (recordingsFresh(volume) ? 'cache-first' : 'cache-and-network'),
    [volume, skip],
  )
  const refreshed = useRef(revision)
  const { data, refetch } = useQuery<{ audioEpisodes: (Item & { durationSeconds: number })[] }>(
    GET_AUDIO_EPISODES,
    {
      variables: { volume },
      skip,
      fetchPolicy: policy,
      nextFetchPolicy: 'cache-first',
    },
  )
  useEffect(() => {
    // Pull-to-refresh overrides the freshness window even if Apollo has already
    // demoted the initial cache-and-network policy to cache-first.
    if (refreshed.current === revision) return
    refreshed.current = revision
    if (!skip) void refetch().catch(() => {})
  }, [revision, skip, refetch])
  return useMemo(() => {
    const list = recordings.filter((t) => t.volume === volume)
    for (const a of skip ? [] : data?.audioEpisodes || []) {
      if (!list.some((t) => t.id === a.id))
        list.push({
          id: a.id,
          volume,
          title: a.title || resolve(a.id).title,
          author: a.author || '溪水旁',
          durationSeconds: a.durationSeconds,
          mins: Math.ceil(a.durationSeconds / 60),
        })
    }
    return remember(list)
  }, [skip, data, volume])
}
export function useArticle(id: string) {
  const volume = Number(id.split(':')[0]),
    trad = usePrefs((s) => s.trad),
    skip = useOffline() || !volume
  const slug = id
    .split(':')
    .pop()!
    .replace(/_[st]$/, trad ? '_t' : '_s')
  const q = useQuery<{ article: Raw | null }>(GET_ARTICLE, { variables: { volume, slug }, skip })
  const fallback = useQuery<{ article: Raw | null }>(GET_ARTICLE, {
    variables: { volume, slug: slug.replace(/_t$/, '_s') },
    skip: skip || !trad || q.loading || !!q.data?.article,
  })
  const raw = skip ? null : q.data?.article || fallback.data?.article
  return {
    item: useMemo(
      () => (raw ? normalize(raw) : local(volume).find((a) => a.id === id) || resolve(id)),
      [id, raw, volume],
    ),
    loading: q.loading || fallback.loading,
  }
}
const offlineText = new WeakMap<Item, string>()
function matches(t: Item, query: string) {
  let text = offlineText.get(t)
  if (text === undefined) {
    const raw = [t.title, t.author, ...(t.content || [])].join(' ')
    text = raw + '\n' + traditional(raw)
    offlineText.set(t, text)
  }
  return text.includes(query)
}
const pageSize = 20
type SearchPage = { search: { articles: Raw[]; total: number } }
export function useSearch(input: string) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(pageSize)
  const [retry, setRetry] = useState(false)
  const trad = usePrefs((s) => s.trad)
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(input.trim())
      setLimit(pageSize)
      setRetry(false)
    }, 320)
    return () => clearTimeout(timer)
  }, [input, trad])
  const skip = useOffline() || !query
  const { data, error, loading, fetchMore } = useQuery<SearchPage>(SEARCH_ARTICLES, {
    skip,
    variables: { query, limit: pageSize, offset: 0, character: trad ? 'traditional' : 'simplified' },
    fetchPolicy: 'no-cache',
    notifyOnNetworkStatusChange: true,
  })
  const offline = skip || (!!error && !data)
  const rows = useMemo(() => {
    if (!query) return []
    if (!offline) return remember((data?.search.articles || []).map(normalize))
    return bundled.flatMap((i) => local(i.id)).filter((t) => matches(t, query))
  }, [query, offline, data])
  const more = () => {
    if (offline) return setLimit((n) => n + pageSize)
    const offset = rows.length
    setRetry(false)
    void fetchMore({
      variables: { offset },
      updateQuery: (previous, { fetchMoreResult: next }) => ({
        search: { ...next.search, articles: [...previous.search.articles, ...next.search.articles] },
      }),
    }).catch(() => setRetry(true))
  }
  return {
    items: offline ? rows.slice(0, limit) : rows,
    loading,
    offline,
    retry,
    more: !loading && (offline ? rows.length > limit : rows.length < (data?.search.total || 0)) ? more : null,
  }
}
