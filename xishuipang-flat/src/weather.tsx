import React, { useEffect, useState } from 'react'
import { AppState, View, StyleSheet } from 'react-native'
import * as Location from 'expo-location'
import { useIsFocused } from '@react-navigation/native'
import { usePrefs, useSession } from './personal/state'
import { T, row, cream } from './ui'
import { Effects } from './effects'
type Kind = 'snow' | 'rain' | 'wind' | 'clear' | 'cloud'
const names = { snow: '雪', rain: '雨', wind: '大风', clear: '晴', cloud: '多云' }
type Forecast = { kind: Kind; temp: number; rise: number; set: number; offset: number }
export function Weather() {
  const focused = useIsFocused()
  const home = useSession((s) => s.tab === 0)
  const mode = usePrefs((s) => s.weatherSource),
    still = usePrefs((s) => s.prefersStill)
  const [active, setActive] = useState(true),
    [now, setNow] = useState(Date.now())
  const [sky, set] = useState<Forecast>(),
    [failed, fail] = useState(false)
  useEffect(() => {
    const handler = AppState.addEventListener('change', (s) => setActive(s === 'active'))
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => {
      handler.remove()
      clearInterval(t)
    }
  }, [])
  useEffect(() => {
    set(undefined)
    fail(false)
    if (!active || !(mode === 'ip' || mode === 'local' || mode === 'toronto')) return
    let ok = true
    const ctrl = new AbortController()
    async function update() {
      try {
        let latitude = 43.78,
          longitude = -79.3
        if (mode === 'ip') {
          const r = await fetch('https://get.geojs.io/v1/ip/geo.json', {
            credentials: 'omit',
            signal: ctrl.signal,
          })
          const data = await r.json()
          latitude = +Number(data.latitude).toFixed(1)
          longitude = +Number(data.longitude).toFixed(1)
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw Error()
        }
        if (mode === 'local') {
          if (!(await Location.getForegroundPermissionsAsync()).granted) throw Error()
          const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low })
          latitude = +coords.latitude.toFixed(1)
          longitude = +coords.longitude.toFixed(1)
        }
        if (!ok) return
        const url =
          'https://api.open-meteo.com/v1/forecast?latitude=' +
          latitude +
          '&longitude=' +
          longitude +
          '&current=temperature_2m,weather_code,wind_speed_10m&daily=sunrise,sunset&forecast_days=1&timezone=auto&timeformat=unixtime'
        const r = await fetch(url, { signal: ctrl.signal, credentials: 'omit' })
        if (!r.ok) throw Error()
        const { current, daily, utc_offset_seconds } = await r.json(),
          code = current.weather_code
        const kind: Kind =
          (code >= 71 && code <= 77) || code === 85 || code === 86
            ? 'snow'
            : code >= 51
              ? 'rain'
              : current.wind_speed_10m > 35
                ? 'wind'
                : code >= 2
                  ? 'cloud'
                  : 'clear'
        if (ok) {
          set({
            kind,
            temp: Math.round(current.temperature_2m),
            rise: daily.sunrise[0],
            set: daily.sunset[0],
            offset: utc_offset_seconds,
          })
          fail(false)
        }
      } catch {
        if (ok) fail(true)
      }
    }
    void update()
    const t = setInterval(update, 1800000)
    return () => {
      ok = false
      ctrl.abort()
      clearInterval(t)
    }
  }, [mode, active])
  const date = new Date(now),
    hour = sky ? new Date(now + sky.offset * 1000).getUTCHours() : date.getHours()
  const p = sky ? (now / 1000 - sky.rise) / (sky.set - sky.rise) : (hour + date.getMinutes() / 60 - 6) / 12
  const preview = mode !== 'ip' && mode !== 'clock' && mode !== 'toronto' && mode !== 'local'
  const kind = sky?.kind || (preview ? mode : 'clear')
  const label = failed
    ? '天气暂不可用'
    : sky
      ? (mode === 'toronto' ? '多伦多 ' : '附近 ') + names[kind] + ' ' + sky.temp + '°'
      : preview
        ? names[kind] + ' · 预览'
        : mode === 'clock'
          ? '设备时间'
          : '更新天气中'
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {(p < 0 || p > 1) && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#001d3845' }]} />}
      {active && focused && home && <Effects kind={kind} still={still} sun={p} />}
      <View
        style={[
          row,
          {
            backgroundColor: '#082638da',
            paddingHorizontal: 12,
            paddingVertical: 5,
            borderRadius: 18,
            position: 'absolute',
            bottom: 8,
            right: 8,
          },
        ]}
      >
        <T size={12} tint={cream}>
          {hour < 5 || hour >= 19
            ? '夜晚'
            : hour < 11
              ? '早晨'
              : hour < 14
                ? '午间'
                : hour < 17
                  ? '午后'
                  : '傍晚'}{' '}
          · {label}
        </T>
      </View>
    </View>
  )
}
