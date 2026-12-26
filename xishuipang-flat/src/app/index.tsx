import React, { useEffect, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
  cancelAnimation,
} from 'react-native-reanimated'
import { usePrefs, useSession, session } from '../personal/state'
import { Paper, Icon, T, Tap, Btn, Pic, Rule, flex, row, color, go, buzz, blockSwipeClick } from '../ui'
import { Home, Archive } from '../magazine'
import { Listen, Mini } from '../listen'
import { Bible } from '../bible'
import { Profile } from '../profile'

const pages = [Home, Archive, Listen, Bible, Profile]
const tabs: [Icon, string][] = [
  ['book-open', '首页'],
  ['columns', '期刊'],
  ['headphones', '聆听'],
  ['book', '圣经'],
  ['user', '我的'],
]
function select(tab: number) {
  session({ tab })
}
function Navigation({ rail = false }: { rail?: boolean }) {
  const c = color(),
    tab = useSession((s) => s.tab)
  return (
    <View style={rail ? { gap: 16 } : { ...row, gap: 0 }}>
      {tabs.map(([icon, title], i) => (
        <Tap key={title} style={rail ? {} : flex} onPress={() => select(i)} label={title}>
          <View
            style={
              rail
                ? [row, { height: 53, paddingLeft: 16, gap: 18 }]
                : { alignItems: 'center', paddingVertical: 7, gap: 4 }
            }
          >
            <Feather name={icon} size={21} color={i === tab ? c.accent : c.muted} />
            <T bold={i === tab} tint={i === tab ? c.accent : c.muted} size={rail ? 17 : 12}>
              {title}
            </T>
          </View>
        </Tap>
      ))}
    </View>
  )
}
function Brand() {
  const pending = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(pending.current), [])
  return (
    <Tap
      label="溪水旁，单击回首页，双击切换全屏"
      onPress={() => {
        if (pending.current !== undefined) {
          clearTimeout(pending.current)
          pending.current = undefined
          session((s) => ({ full: !s.full }))
        } else
          pending.current = setTimeout(() => {
            pending.current = undefined
            select(0)
          }, 280)
      }}
    >
      <View style={row}>
        <View style={{ width: 32 }}>
          <Pic source={require('../../assets/stream-icon.png')} ratio={1} />
        </View>
        <T title size={23}>
          溪水旁
        </T>
      </View>
    </Tap>
  )
}
function Page({ index, width }: { index: number; width: number }) {
  const c = color(),
    PageComponent = pages[index],
    visible = useSession((s) => s.tab === index)
  return (
    <View
      aria-hidden={!visible}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      pointerEvents={visible ? 'auto' : 'none'}
      style={{ width, height: '100%', backgroundColor: c.bg }}
    >
      <PageComponent />
    </View>
  )
}
function Pager() {
  const tab = useSession((s) => s.tab),
    still = usePrefs((s) => s.prefersStill)
  const [width, resize] = useState(0)
  const offset = useSharedValue(0),
    start = useSharedValue(0),
    step = useSharedValue(0)
  const prev = useRef({ width, tab })
  useEffect(() => {
    const snap = still || prev.current.width !== width || Math.abs(prev.current.tab - tab) > 1
    prev.current = { width, tab }
    cancelAnimation(offset)
    offset.value = snap
      ? -tab * width
      : withSpring(-tab * width, { damping: 27, stiffness: 260, overshootClamping: true })
  }, [width, tab, still])
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }))
  const pan = Gesture.Pan()
    .enabled(!!width)
    .activeOffsetX([-18, 18])
    .failOffsetY([-12, 12])
    .maxPointers(1)
    .onStart(() => {
      cancelAnimation(offset)
      start.value = offset.value
      step.value = 0
      runOnJS(blockSwipeClick)()
    })
    .onUpdate((e) => {
      const raw = start.value + e.translationX
      const edge = Math.max(-4 * width, Math.min(0, raw))
      offset.value = edge + (raw - edge) * 0.18
      const impulse = Math.floor(Math.abs(e.translationX) / Math.max(65, width * 0.22))
      if (impulse > step.value) {
        step.value = impulse
        runOnJS(buzz)(Math.abs(e.velocityX) > 900 ? 2 : 0)
      }
    })
    .onEnd((e) => {
      runOnJS(blockSwipeClick)()
      const dx = e.translationX
      const fast = Math.abs(e.velocityX) > 670 && Math.abs(dx) > 35 && dx * e.velocityX > 0
      const next = Math.max(
        0,
        Math.min(4, tab + (Math.abs(dx) > width * 0.48 || fast ? (dx < 0 ? 1 : -1) : 0)),
      )
      offset.value = still
        ? -next * width
        : withSpring(-next * width, {
            damping: 26,
            stiffness: 250,
            velocity: e.velocityX,
            overshootClamping: true,
          })
      if (next !== tab) {
        runOnJS(buzz)(2)
        runOnJS(select)(next)
      }
    })
    .onFinalize((_, ok) => {
      if (!ok) offset.value = still ? -tab * width : withSpring(-tab * width, { damping: 30, stiffness: 300 })
    })
  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View style={[flex, { overflow: 'hidden' }]} onLayout={(e) => resize(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Animated.View style={[{ flexDirection: 'row', height: '100%', width: width * 5 }, style]}>
            {pages.map((_, i) =>
              Math.abs(tab - i) <= 1 ? (
                <Paper key={i} dark={i === 2}>
                  <Page index={i} width={width} />
                </Paper>
              ) : (
                <View key={i} style={{ width }} />
              ),
            )}
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  )
}
export default function Index() {
  const { width } = useWindowDimensions(),
    full = useSession((s) => s.full),
    c = color()
  const rail = width >= 1080 && !full
  return (
    <SafeAreaView style={[flex, { flexDirection: 'row', backgroundColor: c.bg }]}>
      {rail && (
        <View style={{ width: 210, borderRightWidth: 1, borderColor: c.line, padding: 22, gap: 26 }}>
          <Brand />
          <T muted size={11} style={{ letterSpacing: 3 }}>
            BY THE STREAM
          </T>
          <Navigation rail />
          <View style={flex} />
          <Pic name="church" ratio={2.15} fit="contain" />
          <T muted size={13}>
            多伦多华人福音堂
          </T>
        </View>
      )}
      <View style={flex}>
        {full ? (
          <View
            style={{
              position: 'absolute',
              bottom: 12,
              right: 14,
              zIndex: 5,
              backgroundColor: c.bg,
              borderRadius: 24,
            }}
          >
            <Btn icon="minimize" label="退出全屏" onPress={() => session({ full: false })} />
          </View>
        ) : (
          <View style={[row, { paddingHorizontal: 16, minHeight: 60, gap: 4 }]}>
            {!rail && <Brand />}
            {width >= 680 && (
              <T muted size={13} style={{ paddingHorizontal: 18, letterSpacing: 2 }}>
                {new Date().toLocaleDateString('zh-CN')}
              </T>
            )}
            <View style={flex} />
            <Btn icon="search" label="搜索" onPress={() => go('search')} />
            <Btn icon="sliders" label="设置" onPress={() => go('settings')} />
          </View>
        )}
        <Pager />
        {!full && (
          <Paper dark>
            <Mini />
          </Paper>
        )}
        {!rail && !full && (
          <>
            <Rule />
            <Navigation />
          </>
        )}
      </View>
    </SafeAreaView>
  )
}
