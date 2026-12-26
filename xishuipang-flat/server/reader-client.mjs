// Read-only diagnostics. Load the same GraphQL documents, Apollo implementation
// and article normalizer used by Expo, without mounting React Native or a WebView.
import { createRequire } from 'node:module'
import { require as loadTS } from 'tsx/cjs/api'
const requireApp = createRequire(new URL('../package.json', import.meta.url))
const { ApolloClient, HttpLink, InMemoryCache } = requireApp('@apollo/client/core')
export const { normalize } = loadTS('../src/articleModel.ts', import.meta.url)
const documents = loadTS('../lib/graphql/queries.ts', import.meta.url)
export const queries = {
  volumes: documents.GET_VOLUMES,
  volume: documents.GET_ARTICLES_BY_VOLUME,
  metadata: documents.GET_VOLUME,
  article: documents.GET_ARTICLE,
  search: documents.SEARCH_ARTICLES,
  audio: documents.GET_AUDIO_EPISODES,
}
export function readerVolumes(records) {
  return records.filter((r) => Number.isInteger(r.id) && r.id > 0).sort((a, b) => b.id - a.id)
}
export function createReader(request) {
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: new HttpLink({
      uri: 'http://127.0.0.1:4000/graphql',
      fetch: async (_, options) => {
        const json = await request(JSON.parse(options.body))
        return new Response(JSON.stringify(json), { headers: { 'Content-Type': 'application/json' } })
      },
    }),
  })
  return async function gql(op, { v: volume, c: character = 'simplified', slug, q: query, offset = 0 } = {}) {
    const variables = {
      volumes: { limit: 200, offset: 0 },
      volume: { volume, character },
      metadata: { id: volume },
      article: { volume, slug },
      search: { query, character, limit: 10, offset },
      audio: { volume },
    }
    const result = await client.query({
      query: queries[op],
      variables: variables[op],
      fetchPolicy: op === 'search' ? 'no-cache' : 'cache-first',
    })
    return result.data
  }
}
