// src/apollo.js
import { ApolloClient, InMemoryCache, HttpLink, split } from '@apollo/client'
import { setContext } from '@apollo/client/link/context'
import { getMainDefinition } from '@apollo/client/utilities'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { createClient as createWsClient } from 'graphql-ws'
import { nhost } from './nhost'

// Work across nhost-js v2/v3
const getHttpUrl = () =>
  nhost.graphql?.getUrl?.() ?? nhost.graphql?.httpUrl ?? nhost.graphql?.url
const getWsUrl = () =>
  nhost.graphql?.getWsUrl?.() ?? nhost.graphql?.wsUrl ?? getHttpUrl().replace(/^http/, 'ws')

// HTTP link + auth
const httpLink = new HttpLink({ uri: getHttpUrl() })
const authLink = setContext(async (_, { headers }) => {
  const token = await nhost.auth.getAccessToken()
  return {
    headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  }
})

// WS link (lazy + sends token)
const wsClient = createWsClient({
  url: getWsUrl(),
  lazy: true,                       // connect only when a subscription starts
  retryAttempts: Infinity,
  shouldRetry: () => true,
  connectionParams: async () => {
    const token = await nhost.auth.getAccessToken()
    return token ? { headers: { Authorization: `Bearer ${token}` } } : {}
  }
})
const wsLink = new GraphQLWsLink(wsClient)

// Route subs -> WS, others -> HTTP
const splitLink = split(
  ({ query }) => {
    const def = getMainDefinition(query)
    return def.kind === 'OperationDefinition' && def.operation === 'subscription'
  },
  wsLink,
  authLink.concat(httpLink)
)

export const apolloClient = new ApolloClient({
  link: splitLink,
  cache: new InMemoryCache()
})

// Reconnect WS when the auth token changes (login/logout/refresh)
nhost.auth.onTokenChanged(() => {
  try { wsClient.dispose() } catch {}
})