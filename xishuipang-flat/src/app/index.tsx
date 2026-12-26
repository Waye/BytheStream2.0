import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  Easing,
  runOnJS,
  cancelAnimation,
} from 'react-native-reanimated'
import { usePrefs, useSession, session } from '../personal/state'
import { Paper, Icon, T, Tap, Btn, Pic, Rule, flex, row, color, go, buzz, blockSwipeClick } from '../ui'
import { settlePage, elasticOffset } from '../motion'
import { Home, Archive } from '../magazine'
import { Listen, Mini } from '../listen'
import { Bible } from '../bible'
import { Profile } from '../profile'

const pages = [Home, Archive, Listen, Bible, Profile].map((Component) => React.memo(Component))
const lastPage = pages.length - 1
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
  const settling = useRef(-1)
  const selectAfterSwipe = React.useCallback((next: number) => {
    settling.current = next
    select(next)
  }, [])
  useLayoutEffect(() => {
    // A swipe already has a velocity-aware animation on the UI thread.
    if (!still && prev.current.width === width && settling.current === tab) {
      prev.current = { width, tab }
      settling.current = -1
      return
    }
    settling.current = -1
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
      offset.value = elasticOffset(raw, width, lastPage)
      const interval = Math.max(52, width * (Math.abs(e.velocityX) > 900 ? 0.15 : 0.23))
      const impulse = Math.floor(Math.abs(e.translationX) / interval)
      if (impulse > step.value) {
        step.value = impulse
        runOnJS(buzz)(Math.abs(e.velocityX) > 900 ? 2 : 0)
      }
    })
    .onEnd((e) => {
      runOnJS(blockSwipeClick)()
      const next = settlePage(tab, width, e.translationX, e.velocityX, lastPage)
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
        runOnJS(selectAfterSwipe)(next)
      }
    })
    .onFinalize((_, ok) => {
      if (!ok) offset.value = still ? -tab * width : withSpring(-tab * width, { damping: 30, stiffness: 300 })
    })
  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <View style={[flex, { overflow: 'hidden' }]} onLayout={(e) => resize(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Animated.View
            style={[{ flexDirection: 'row', height: '100%', width: width * pages.length }, style]}
          >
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
// Keep the pager mounted while the bars move out. Use measured heights so
// larger system fonts and a folded player reclaim exactly their own space.
function ReaderBar({ top = false, children }: { top?: boolean; children: React.ReactNode }) {
  const full = useSession((s) => s.full)
  const still = usePrefs((s) => s.prefersStill)
  const [height, measure] = useState(0)
  const amount = useSharedValue(full ? 0 : 1)
  useLayoutEffect(() => {
    const next = full ? 0 : 1
    amount.value = still ? next : withTiming(next, { duration: 220, easing: Easing.out(Easing.cubic) })
  }, [full, still])
  const style = useAnimatedStyle(() => {
    const margin = (amount.value - 1) * height
    return { opacity: amount.value, marginTop: top ? margin : 0, marginBottom: top ? 0 : margin }
  })
  return (
    <Animated.View
      onLayout={(e) => measure(e.nativeEvent.layout.height)}
      aria-hidden={full}
      accessibilityElementsHidden={full}
      importantForAccessibility={full ? 'no-hide-descendants' : 'auto'}
      pointerEvents={full ? 'none' : 'auto'}
      style={[{ flexShrink: 0 }, style]}
    >
      {children}
    </Animated.View>
  )
}
export default function Index() {
  const { width } = useWindowDimensions(),
    full = useSession((s) => s.full),
    c = color()
  const rail = width >= 1080
  return (
    <SafeAreaView style={[flex, { flexDirection: 'row', backgroundColor: c.bg }]}>
      {rail && !full && (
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
      <View style={[flex, { overflow: 'hidden' }]}>
        {full && (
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
        )}
        <ReaderBar top>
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
        </ReaderBar>
        <Pager />
        <ReaderBar>
          <Paper dark>
            <Mini />
          </Paper>
          {!rail && (
            <>
              <Rule />
              <Navigation />
            </>
          )}
        </ReaderBar>
      </View>
    </SafeAreaView>
  )
}
