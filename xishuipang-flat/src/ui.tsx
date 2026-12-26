import React, { createContext, useContext, ReactNode } from 'react'
import {
  View,
  Text,
  Pressable,
  Platform,
  TextInput,
  StyleSheet,
  TextStyle,
  StyleProp,
  ViewStyle,
  useWindowDimensions,
  ScrollView,
  KeyboardAvoidingView,
} from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { Image, ImageSource } from 'expo-image'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  withSequence,
  cancelAnimation,
} from 'react-native-reanimated'
import { art } from './generated/art'
import { prefs, usePrefs, useSession, session } from './personal/state'
import { traditional } from './data'

export const themes = [
  ['暖白', '#f9ecdc', '#102f42', '#506470', '#d8cbb9', '#c74521'],
  ['夜读', '#102f42', '#fff0dd', '#c0d1d3', '#355568', '#ff875c'],
  ['旧纸', '#efdfc2', '#483428', '#705b48', '#ceb99a', '#ad4324'],
  ['春日', '#edf0df', '#193e36', '#526955', '#c7d3bb', '#a9391c'],
  ['夏湖', '#e3eff0', '#14364a', '#486675', '#bfd6db', '#b54221'],
  ['秋枫', '#f6e2d4', '#48291e', '#7f5144', '#dbbbaa', '#a53619'],
  ['冬雪', '#f2f5f6', '#243448', '#56687d', '#c8d3db', '#b73e1f'],
].map(([name, bg, ink, muted, line, accent]) => ({ name, bg, ink, muted, line, accent }))
export const navy = '#102f42',
  orange = '#f56138',
  cream = '#fff0dd'
const Theme = createContext(themes[0])
export const color = () => useContext(Theme)
export function Paper({ dark, children }: { dark?: boolean; children: ReactNode }) {
  const theme = usePrefs((s) => s.theme)
  return <Theme.Provider value={themes[dark ? 1 : theme] || themes[0]}>{children}</Theme.Provider>
}
export function buzz(level = 1) {
  if (Platform.OS === 'web' || !prefs().haptics) return
  const h = Haptics.ImpactFeedbackStyle
  void Haptics.impactAsync(
    prefs().lightTouch || level === 0 ? h.Light : level > 1 ? h.Heavy : h.Medium,
  ).catch(() => {})
}
export type Icon = React.ComponentProps<typeof Feather>['name']
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 10 }
export const wrap: ViewStyle = { ...row, flexWrap: 'wrap' }
export const flex = { flex: 1, minWidth: 0 }
const serif = Platform.select({
  ios: 'Songti SC',
  android: 'serif',
  web: '"Songti SC","Noto Serif SC",Georgia,serif',
})
export function T({
  children,
  size = 16,
  muted = false,
  bold = false,
  title = false,
  tint,
  lines,
  style,
  plain = false,
}: {
  children: ReactNode
  size?: number
  muted?: boolean
  bold?: boolean
  title?: boolean
  tint?: string
  lines?: number
  style?: StyleProp<TextStyle>
  plain?: boolean
}) {
  const c = color(),
    trad = usePrefs((s) => s.trad)
  const transform = (s: ReactNode) => (trad && !plain && typeof s === 'string' ? traditional(s) : s)
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          fontSize: size,
          color: tint || (muted ? c.muted : c.ink),
          lineHeight: Math.ceil(size * (title ? 1.36 : 1.57)),
          fontFamily: title ? serif : undefined,
          fontWeight: bold || title ? '600' : '400',
          flexShrink: 1,
        },
        style,
      ]}
    >
      {Array.isArray(children) ? children.map(transform) : transform(children)}
    </Text>
  )
}
let blockedUntil = 0
export function blockSwipeClick() {
  blockedUntil = Date.now() + 160
}
export function Tap({
  children,
  onPress,
  label,
  style,
  level = 1,
  motion = 'tap',
  disabled = false,
}: {
  children: ReactNode
  onPress: () => void
  label?: string
  style?: StyleProp<ViewStyle>
  level?: number
  motion?: 'tap' | 'play' | 'forward' | 'back' | 'speed'
  disabled?: boolean
}) {
  const scale = useSharedValue(1)
  const anim = useAnimatedStyle(() => {
    const shift = motion === 'back' ? -1 : motion === 'forward' ? 1 : 0
    return { transform: [{ translateX: shift * (1 - scale.value) * 32 }, { scale: scale.value }] }
  })
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPressIn={() => {
        if (!prefs().prefersStill) scale.value = withTiming(motion === 'tap' ? 0.96 : 0.86, { duration: 85 })
      }}
      onPressOut={() => {
        if (prefs().prefersStill) {
          cancelAnimation(scale)
          scale.value = 1
          return
        }
        if (motion === 'tap') scale.value = withSpring(1, { damping: 16, stiffness: 320 })
        else {
          // Even an instantaneous tap gets a visible press/release envelope.
          const ms = motion === 'speed' ? 95 - level * 20 : 65
          scale.value = withSequence(
            withTiming(0.86, { duration: ms }),
            withSpring(1, {
              damping: 12,
              stiffness: motion === 'speed' ? 250 + level * 130 : 430,
              mass: 0.65,
            }),
          )
        }
      }}
      onPress={() => {
        if (Date.now() < blockedUntil) return
        buzz(level)
        onPress()
      }}
      style={[style, disabled && { opacity: 0.4 }]}
    >
      <Animated.View style={anim}>{children}</Animated.View>
    </Pressable>
  )
}
export function Btn({
  icon,
  text,
  onPress,
  active,
  solid,
  label,
  level,
  disabled,
  speed,
}: {
  speed?: boolean
  icon?: Icon
  text?: string
  onPress: () => void
  active?: boolean
  solid?: boolean
  label?: string
  level?: number
  disabled?: boolean
}) {
  const c = color(),
    tint = solid ? navy : active ? c.accent : c.ink
  return (
    <Tap
      level={level}
      disabled={disabled}
      onPress={onPress}
      label={label || text || icon}
      motion={
        speed
          ? 'speed'
          : icon === 'play' || icon === 'pause'
            ? 'play'
            : icon === 'skip-forward'
              ? 'forward'
              : icon === 'skip-back'
                ? 'back'
                : 'tap'
      }
    >
      <View
        style={[
          row,
          {
            minHeight: solid && !text && (icon === 'play' || icon === 'pause') ? 54 : 44,
            minWidth: solid && !text && (icon === 'play' || icon === 'pause') ? 54 : 44,
            paddingHorizontal: solid && text ? 16 : 4,
            justifyContent: 'center',
            borderRadius: solid ? 30 : 0,
            backgroundColor: solid ? orange : 'transparent',
          },
        ]}
      >
        {icon && <Feather name={icon} size={text ? 17 : 21} color={tint} />}
        {!!text && (
          <T bold size={15} tint={tint}>
            {text}
          </T>
        )}
      </View>
    </Tap>
  )
}
export function Pic({
  name,
  source,
  ratio = 2.1,
  fit = 'cover',
  alt,
}: {
  name?: string
  source?: number | ImageSource
  ratio?: number
  fit?: 'contain' | 'cover'
  alt?: string
}) {
  const [bad, setBad] = React.useState(false)
  const uri = typeof source === 'object' ? source.uri : source
  React.useEffect(() => setBad(false), [uri])
  return (
    <Image
      accessibilityLabel={alt}
      contentFit={fit}
      source={(!bad && source) || art[name || 'bible']}
      onError={() => setBad(true)}
      cachePolicy="memory-disk"
      style={{ width: '100%', aspectRatio: ratio, borderBottomLeftRadius: ratio > 1 ? 30 : 8 }}
    />
  )
}
export function Field({
  value,
  onChange,
  placeholder,
  multiline = false,
}: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  multiline?: boolean
}) {
  const c = color()
  return (
    <TextInput
      value={value}
      accessibilityLabel={placeholder}
      onChangeText={onChange}
      multiline={multiline}
      placeholder={placeholder}
      placeholderTextColor={c.muted}
      style={{
        padding: 13,
        color: c.ink,
        fontSize: 16,
        lineHeight: 24,
        minHeight: multiline ? 128 : 46,
        borderWidth: 1,
        borderColor: c.muted,
        borderRadius: 10,
        textAlignVertical: multiline ? 'top' : 'center',
      }}
    />
  )
}
export function Rule() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: color().line }} />
}
export function Heading({
  title,
  action,
  onPress,
}: {
  title: string
  action?: string
  onPress?: () => void
}) {
  return (
    <View style={[row, { marginTop: 16, minHeight: 44 }]}>
      <View style={{ backgroundColor: orange, width: 9, height: 9, borderRadius: 9 }} />
      <T bold size={18} style={flex}>
        {title}
      </T>
      {onPress && <Btn text={action} icon="arrow-right" onPress={onPress} />}
    </View>
  )
}
export function Panel({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { width } = useWindowDimensions()
  return (
    <View
      style={{
        width: '100%',
        maxWidth: wide ? 1180 : 790,
        alignSelf: 'center',
        paddingHorizontal: width < 600 ? 20 : 34,
        gap: 15,
        paddingVertical: 20,
        paddingBottom: 48,
      }}
    >
      {children}
    </View>
  )
}
export function go(page: string, params: Record<string, string> = {}) {
  router.push({ pathname: '/' + page, params })
}
export function home(tab = 0) {
  session({ tab })
  if (router.canDismiss()) router.dismissAll()
  else router.replace('/')
}
export function back() {
  if (router.canGoBack()) router.back()
  else home()
}
export function jump(b: number, c: number, v = 1) {
  usePrefs.setState({ book: b, chapter: c, verse: v })
  session({ focus: Date.now() })
  home(3)
}
export function Frame({
  title,
  children,
  tools,
  wide = false,
}: {
  title: string
  children: ReactNode
  tools?: ReactNode
  wide?: boolean
}) {
  const c = color(),
    full = useSession((s) => s.full)
  return (
    <SafeAreaView style={[flex, { backgroundColor: c.bg }]}>
      <KeyboardAvoidingView style={flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!full && (
          <View
            style={[
              row,
              { paddingHorizontal: 10, maxWidth: 1180, width: '100%', alignSelf: 'center', minHeight: 56 },
            ]}
          >
            <Btn icon="arrow-left" label="返回" onPress={back} />
            <Tap onPress={() => home()} style={flex}>
              <T bold lines={1}>
                {title}
              </T>
            </Tap>
            {tools}
          </View>
        )}
        {full && (
          <View style={row}>
            <Btn icon="arrow-left" label="返回" onPress={back} />
            <Btn icon="minimize" text="退出全屏" onPress={() => session({ full: false })} />
          </View>
        )}
        <ScrollView keyboardShouldPersistTaps="handled" style={flex}>
          <Panel wide={wide}>{children}</Panel>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
