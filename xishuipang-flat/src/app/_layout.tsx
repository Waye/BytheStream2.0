import 'react-native-gesture-handler'
import React, { useEffect, useState } from 'react'
import { View, ActivityIndicator, AccessibilityInfo } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Stack, usePathname } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ApolloProvider } from '@apollo/client'
import { apolloClient, cacheReady } from '../../lib/graphql/client'
import { initialize, useSession, usePrefs, change } from '../personal/state'
import { Paper, flex, color, T } from '../ui'
import { startPlayback } from '../playback'
import { Mini } from '../listen'

import { CatalogContext, useCatalogSource } from '../data'

function Catalog({ children }: { children: React.ReactNode }) {
  const catalog = useCatalogSource()
  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>
}

function Shell() {
  const c = color(),
    ready = useSession((s) => s.ready),
    error = useSession((s) => s.error)
  const full = useSession((s) => s.full),
    still = usePrefs((s) => s.prefersStill)
  const path = usePathname(),
    [hydrated, markHydrated] = useState(false)
  useEffect(() => {
    let alive = true,
      stop: (() => void) | undefined
    Promise.all([initialize(), cacheReady]).then(() => {
      if (!alive) return
      stop = startPlayback()
      markHydrated(true)
      AccessibilityInfo.isReduceMotionEnabled()
        .then((reduced) => {
          if (reduced) change({ prefersStill: true })
        })
        .catch(() => {})
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [])
  return (
    <View style={[flex, { backgroundColor: c.bg }]}>
      <StatusBar style={c.bg === '#102f42' ? 'light' : 'dark'} hidden={full} />
      {!!error && <T tint={c.accent}>{error}</T>}
      {ready && hydrated ? (
        <Catalog>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: still ? 'none' : 'slide_from_right',
              contentStyle: { backgroundColor: c.bg },
            }}
          />
        </Catalog>
      ) : (
        <ActivityIndicator style={flex} color={c.ink} />
      )}
      {path !== '/' && path !== '/player' && !full && (
        <Paper dark>
          <Mini bottom />
        </Paper>
      )}
    </View>
  )
}
export default function Layout() {
  const tab = useSession((s) => s.tab),
    path = usePathname()
  const dark = path === '/player' || path === '/lists' || path === '/queue' || (path === '/' && tab === 2)
  return (
    <GestureHandlerRootView style={flex}>
      <SafeAreaProvider>
        <ApolloProvider client={apolloClient}>
          <Paper dark={dark}>
            <Shell />
          </Paper>
        </ApolloProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
