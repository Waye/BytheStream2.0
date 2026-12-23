import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Slot, router, usePathname } from 'expo-router';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ApolloProvider } from '@apollo/client';
import { apolloClient } from '../lib/graphql';
import { ThemeProvider, useTheme } from '../lib/theme';
import { useAppStore } from '../lib/store';
import { PlaylistSheet } from '../lib/ui/Listening'
import { MiniPlayer } from '../lib/ui';

function AppShell() {
  const { theme, themeName } = useTheme();
  const path = usePathname();
  const chrome = path==='/listen' ? '#0c2f42' : path==='/bible' ? '#faf0e1' : theme.bgCanvas;
  const { width } = useWindowDimensions();
  const isMobile = width < 768;
  const insets = useSafeAreaInsets();
  const hasAudio = useAppStore(s=> !!s.queue[s.currentIdx]);
  const miniPlayerHeight = hasAudio ? (isMobile ? 80 : 92) + insets.bottom : insets.bottom;

  // 启动：恢复登录状态 + 加载本地音频收藏
  const bootstrapAuth = useAppStore(s => s.bootstrapAuth);
  useEffect(() => { bootstrapAuth(); }, [bootstrapAuth]);

  return (
    <View style={{ flex: 1, backgroundColor: chrome, paddingTop: insets.top }}>
      <StatusBar style={path==='/listen' || (themeName==='dark' && path!=='/bible') ? 'light' : 'dark'} />
      <View style={{ flex: 1, paddingBottom: miniPlayerHeight }}>
        <Slot />
      </View>
      <PlaylistSheet/>
      <MiniPlayer onOpenQueue={() => router.push('/queue')} bottomInset={insets.bottom} />
    </View>
  );
}

export default function RootLayout() {
  const themeName = useAppStore(s => s.theme);
  return (
    <ApolloProvider client={apolloClient}>
      <SafeAreaProvider>
        <ThemeProvider themeName={themeName}>
          <AppShell />
        </ThemeProvider>
      </SafeAreaProvider>
    </ApolloProvider>
  );
}
