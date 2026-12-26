import React, { useEffect, useState } from 'react'
import { View, Platform, TextInput, ActivityIndicator } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { exchangeCodeAsync } from 'expo-auth-session'
import * as Google from 'expo-auth-session/providers/google'
import * as Facebook from 'expo-auth-session/providers/facebook'
import { useQuery } from '@apollo/client'
import { accountsEnabled } from '../../lib/graphql/client'
import { LOGIN_METHODS } from '../../lib/graphql'
import { sendCode, signIn, signOut, useAccount } from '../account'
import { back, Btn, color, Frame, go, home, Pic, Rule, T } from '../ui'

if (Platform.OS === 'web') WebBrowser.maybeCompleteAuthSession()

const googleId = Platform.select({
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  default: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
})?.trim()
const facebookId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim()
type Callbacks = { busy: boolean; start: () => void; finish: (message?: string) => void }

// Mount SDK hooks only when this platform and the server both have credentials.
function GoogleButton({ busy, start, finish }: Callbacks) {
  const [request, , prompt] = Google.useIdTokenAuthRequest({
    clientId: googleId,
    shouldAutoExchangeCode: false,
  })
  return <Btn text="使用 Google 登录" disabled={busy || !request} onPress={async () => {
    if (!request) return
    start()
    try {
      const result = await prompt()
      if (result.type !== 'success') return finish(result.type === 'error' ? 'Google 授权失败，请重试。' : '')
      let idToken = result.params.id_token || result.authentication?.idToken
      if (!idToken && result.params.code && request.codeVerifier) {
        const tokens = await exchangeCodeAsync({
          clientId: request.clientId,
          redirectUri: request.redirectUri,
          code: result.params.code,
          extraParams: { code_verifier: request.codeVerifier },
        }, Google.discovery)
        idToken = tokens.idToken
      }
      if (!idToken) throw Error()
      await signIn('GOOGLE', { idToken })
      home()
    } catch { finish('Google 登录失败，请重试。') }
  }} />
}

function FacebookButton({ busy, start, finish }: Callbacks) {
  const [request, , prompt] = Facebook.useAuthRequest({ clientId: facebookId })
  return <Btn text="使用 Facebook 登录" disabled={busy || !request} onPress={async () => {
    start()
    try {
      const result = await prompt()
      if (result.type !== 'success') return finish(result.type === 'error' ? 'Facebook 授权失败，请重试。' : '')
      const accessToken = result.authentication?.accessToken || result.params.access_token
      if (!accessToken) throw Error()
      await signIn('FACEBOOK', { accessToken })
      home()
    } catch { finish('Facebook 登录失败，请重试。') }
  }} />
}

function EmailForm({ busy, start, finish }: Callbacks) {
  const c = color()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState('')
  const [remaining, setRemaining] = useState(0)
  const address = email.trim().toLowerCase()
  const input = { color: c.ink, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 12, fontSize: 17 }
  useEffect(() => {
    if (!remaining) return
    const timer = setTimeout(() => setRemaining((n) => Math.max(n - 1, 0)), 1000)
    return () => clearTimeout(timer)
  }, [remaining])
  async function request() {
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address)) return finish('请填写有效的邮箱地址。')
    start()
    try {
      await sendCode(address)
      setSent(address)
      setCode('')
      setRemaining(60)
      finish('验证码已发送，5 分钟内有效。')
    } catch { finish('暂时无法发送验证码，请稍后重试。') }
  }
  async function confirm() {
    if (!sent || address !== sent || code.length !== 6) return
    start()
    try {
      await signIn('EMAIL', { email: sent, code })
      home()
    } catch { finish('登录失败。请检查验证码和网络，或重新发送。') }
  }
  return (
    <View style={{ gap: 12 }}>
      <T bold>邮箱登录</T>
      <TextInput accessibilityLabel="邮箱地址" value={email} onChangeText={setEmail}
        autoCapitalize="none" autoComplete="email" autoCorrect={false} keyboardType="email-address"
        editable={!busy} maxLength={254} placeholder="邮箱地址" placeholderTextColor={c.muted} style={input} />
      {!!sent && sent === address && (
        <>
          <TextInput accessibilityLabel="六位验证码" value={code} keyboardType="number-pad" maxLength={6}
            editable={!busy} autoComplete="one-time-code" placeholder="六位验证码" placeholderTextColor={c.muted}
            onChangeText={(text) => setCode(text.replace(/\D/g, ''))} style={input} />
          <Btn text="验证并登录" solid disabled={busy || code.length !== 6} onPress={confirm} />
        </>
      )}
      <Btn text={remaining ? remaining + ' 秒后可重发' : sent ? '重新发送验证码' : '发送验证码'}
        disabled={busy || remaining > 0 || !address} onPress={request} />
    </View>
  )
}

export default function Login() {
  const c = color()
  const user = useAccount((s) => s.user)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const { data, error, loading, refetch } = useQuery<{ loginMethods: string[] }>(LOGIN_METHODS, {
    skip: !accountsEnabled || !!user, fetchPolicy: 'no-cache',
  })
  const methods = data?.loginMethods ?? []
  const actions = {
    busy,
    start() { setBusy(true); setMessage('') },
    finish(text = '') { setBusy(false); setMessage(text) },
  }
  const unavailable = (name: string) => (
    <Btn text={name === '邮箱' ? '邮箱登录' : '使用 ' + name + ' 登录'} icon="lock" onPress={() =>
      setMessage(name + (name === '邮箱' ? '验证码服务暂未开放。' : ' 登录暂未开放。') + '可继续以访客身份阅读。')
    } disabled={busy} />
  )
  return (
    <Frame title={user ? '我的账号' : '用户登录'}>
      <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', gap: 14 }}>
        <Pic name="church" fit="contain" ratio={2.15} />
        <T title size={27} plain>{user ? user.name || user.email || '溪畔读者' : '欢迎回到溪水旁'}</T>
        {user ? (
          <>
            <T muted plain>{user.provider} · {user.email || '已登录'}</T>
            <T>退出后，这台设备上的笔记、收藏和歌单都会保留。</T>
            <Btn icon="log-out" text="退出登录" solid onPress={() => { signOut(); back() }} />
          </>
        ) : (
          <>
            <T muted size={15}>{accountsEnabled ? '首次登录将创建账号。本次会话在应用重启后结束。' :
              '当前为访客预览，登录服务尚未开放。阅读、聆听和记笔记均可直接使用。'}</T>
            {loading ? <ActivityIndicator color={c.ink} /> : error ? (
              <Btn icon="refresh-cw" text="无法连接账号服务，重试" onPress={() => void refetch().catch(() => {})} />
            ) : (
              <View style={{ gap: 6, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line, paddingVertical: 8 }}>
                {googleId && methods.includes('GOOGLE') ? <GoogleButton {...actions} /> : unavailable('Google')}
                <Rule />
                {facebookId && methods.includes('FACEBOOK') ? <FacebookButton {...actions} /> : unavailable('Facebook')}
                <Rule />
                {methods.includes('EMAIL') ? <EmailForm {...actions} /> : unavailable('邮箱')}
              </View>
            )}
            {busy && <ActivityIndicator color={c.ink} />}
            {!!message && <View accessibilityLiveRegion="polite"><T tint={c.accent} size={15}>{message}</T></View>}
            <Btn text="继续以访客身份阅读" icon="book-open" solid disabled={busy} onPress={() => home()} />
          </>
        )}
        <T muted size={14}>笔记、收藏和歌单仅保存在这台设备上。</T>
        <Btn text="隐私与声明" onPress={() => go('about')} />
      </View>
    </Frame>
  )
}
