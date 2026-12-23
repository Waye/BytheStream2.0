import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, useWindowDimensions } from 'react-native';
import Slider from '@react-native-community/slider';
import { router } from 'expo-router';

import { useAppStore } from '../store';
import { useTheme, radius, spacing, fontSize } from '../theme';
import { connectPlayer, seek } from '../playback/engine';
import { parseChapter } from '../scripture/catalog';

function fmt(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function MiniPlayer({ onOpenQueue, bottomInset = 0 }: { onOpenQueue?: () => void; bottomInset?: number }) {
  const { theme } = useTheme();
  const { width } = useWindowDimensions();
  const isMobile = width < 768;

  const queue = useAppStore(s => s.queue);
  const currentIdx = useAppStore(s => s.currentIdx);
  const playing = useAppStore(s => s.playing);
  const togglePlay = useAppStore(s => s.togglePlay);
  const next = useAppStore(s => s.next);
  const prev = useAppStore(s => s.prev);
  useEffect(connectPlayer, []);

  const audioPosition = useAppStore(s => s.audioPosition);
  const audioDuration = useAppStore(s => s.audioDuration);
  const audioLoading = useAppStore(s => s.audioLoading);
  const audioError = useAppStore(s => s.audioError);
  const [seeking, setSeeking] = useState(false);
  const [seekValue, setSeekValue] = useState(0);
  const track = queue[currentIdx];
  if (!track) return null;
  const sliderValue = seeking ? seekValue : audioPosition;

  return (
    <View style={{
      position: 'absolute', bottom: 0, left: 0, right: 0,
      backgroundColor: theme.bgElevated,
      borderTopWidth: 1, borderTopColor: theme.borderSoft,
      paddingBottom: bottomInset,
    }}>
      {/* 进度条（可拖动） */}
      <View style={{ paddingHorizontal: isMobile ? spacing.sm : spacing.md, paddingTop: 2 }}>
        <Slider
          style={{ width: '100%', height: 24 }}
          minimumValue={0}
          maximumValue={Number.isFinite(audioDuration) && audioDuration > 0 ? audioDuration : 1}
          value={Number.isFinite(sliderValue) ? sliderValue : 0}
          minimumTrackTintColor={theme.brand}
          maximumTrackTintColor={theme.borderSoft}
          thumbTintColor={theme.brand}
          onSlidingStart={() => setSeeking(true)}
          onValueChange={(v) => setSeekValue(v)}
          onSlidingComplete={async (v) => {
            setSeeking(false);
            seek(v);
          }}
          disabled={!audioDuration}
        />
      </View>

      {/* 主行 */}
      <View style={{
        paddingHorizontal: isMobile ? spacing.md : spacing.xl,
        paddingBottom: isMobile ? spacing.sm : spacing.md,
        flexDirection: 'row', alignItems: 'center',
      }}>
        {/* 标题信息 */}
        <Pressable
          onPress={() => {
            if (!track) return;
            const c = parseChapter(track.id);
            if (c) return router.navigate({pathname:'/bible',params:c});
            if (track.id.startsWith('pod-')) return router.navigate('/listen');
            router.push(`/article/${encodeURIComponent(String(track.id))}`);
          }}
          style={{ flex: 1, minWidth: 0, marginRight: spacing.md }}
        >
          <Text
            numberOfLines={1}
            style={{ color: theme.textPrimary, fontSize: fontSize.body, fontWeight: '600' }}
          >
            {track.title}
          </Text>
          <Text
            numberOfLines={1}
            style={{
              color: theme.textSecondary,
              fontSize: fontSize.small, marginTop: 2,
            }}
          >
            {audioError
              ? audioError
              : `${track.author}  ·  ${fmt(sliderValue)} / ${fmt(audioDuration)}`}
          </Text>
        </Pressable>

        {/* 控制按钮 */}
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconBtn onPress={()=>{if(currentIdx>0)prev();else seek(0)}} theme={theme}>
            <PrevIcon color={theme.textPrimary} />
          </IconBtn>

          <Pressable
            onPress={togglePlay}
            accessibilityLabel={playing?'暂停':'播放'}
            style={{
              width: 44, height: 44, borderRadius: 22,
              alignItems: 'center', justifyContent: 'center',
              backgroundColor: theme.brand,
              marginHorizontal: 4,
            }}
          >
            {audioLoading
              ? <ActivityIndicator size="small" color={theme.onBrand} />
              : playing
                ? <PauseIcon color={theme.onBrand} />
                : <PlayIcon color={theme.onBrand} />}
          </Pressable>

          <IconBtn onPress={() => {if(currentIdx+1<queue.length) next()}} theme={theme}>
            <NextIcon color={theme.textPrimary} />
          </IconBtn>

          {/* 队列按钮 + 数字徽章 */}
          <Pressable
            onPress={onOpenQueue || (() => router.push('/queue'))}
            style={{
              width: 36, height: 36,
              alignItems: 'center', justifyContent: 'center',
              marginLeft: 4,
            }}
          >
            <HamburgerIcon color={theme.textPrimary} />
            {queue.length > 0 && (
              <View style={{
                position: 'absolute',
                top: 2, right: 2,
                minWidth: 16, height: 16, borderRadius: 8,
                backgroundColor: theme.danger,
                alignItems: 'center', justifyContent: 'center',
                paddingHorizontal: 4,
              }}>
                <Text style={{
                  color: theme.bgCanvas,
                  fontSize: 10, fontWeight: '700',
                }}>
                  {queue.length > 99 ? '99+' : queue.length}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ─── 小工具 ───
function IconBtn({ onPress, children, theme }: any) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        width: 36, height: 36,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      {children}
    </Pressable>
  );
}

// SVG-like 几何图形用 View 堆出来（保证跨平台字体不挂）
function PlayIcon({ color }: { color: string }) {
  return (
    <View style={{
      width: 0, height: 0,
      borderTopWidth: 7, borderBottomWidth: 7,
      borderLeftWidth: 12,
      borderTopColor: 'transparent',
      borderBottomColor: 'transparent',
      borderLeftColor: color,
      marginLeft: 3, // 视觉居中补偿
    }} />
  );
}

function PauseIcon({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      <View style={{ width: 4, height: 14, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ width: 4, height: 14, backgroundColor: color, borderRadius: 1 }} />
    </View>
  );
}

function PrevIcon({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 2, height: 12, backgroundColor: color, marginRight: 1 }} />
      <View style={{
        width: 0, height: 0,
        borderTopWidth: 6, borderBottomWidth: 6,
        borderRightWidth: 9,
        borderTopColor: 'transparent',
        borderBottomColor: 'transparent',
        borderRightColor: color,
      }} />
    </View>
  );
}

function NextIcon({ color }: { color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{
        width: 0, height: 0,
        borderTopWidth: 6, borderBottomWidth: 6,
        borderLeftWidth: 9,
        borderTopColor: 'transparent',
        borderBottomColor: 'transparent',
        borderLeftColor: color,
      }} />
      <View style={{ width: 2, height: 12, backgroundColor: color, marginLeft: 1 }} />
    </View>
  );
}

function HamburgerIcon({ color }: { color: string }) {
  return (
    <View style={{ width: 18, height: 14, justifyContent: 'space-between' }}>
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
    </View>
  );
}
