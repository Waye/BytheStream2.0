import React, { useState } from 'react'
import { View } from 'react-native'
import * as Location from 'expo-location'
import { Frame, Heading, Field, T, Btn, themes, wrap, go } from '../ui'
import { change, usePrefs } from '../personal/state'
import { useShallow } from 'zustand/react/shallow'
import { Weather } from '../personal/model'
import { useCatalog } from '../data'
import { useAccount } from '../account'
const conditions: [Weather, string][] = [
  ['clock', '设备时间'],
  ['toronto', '多伦多'],
  ['local', '设备定位'],
  ['ip', '网络估位'],
  ['clear', '晴'],
  ['snow', '雪'],
  ['rain', '雨'],
  ['wind', '风'],
]
export default function Settings() {
  const s = usePrefs(
      useShallow(
        ({
          deviceLabel,
          theme,
          size,
          trad,
          weatherSource,
          haptics,
          lightTouch,
          prefersStill,
          preferOffline,
        }) => ({
          deviceLabel,
          theme,
          size,
          trad,
          weatherSource,
          haptics,
          lightTouch,
          prefersStill,
          preferOffline,
        }),
      ),
    ),
    [name, set] = useState(s.deviceLabel),
    [message, msg] = useState('')
  const { status, volumes } = useCatalog()
  const user = useAccount((s) => s.user)
  async function choose(weatherSource: Weather) {
    msg('')
    if (weatherSource === 'local') {
      try {
        if (!(await Location.requestForegroundPermissionsAsync()).granted) throw Error()
      } catch {
        msg('未获得位置权限，保留当前设置。')
        return
      }
    }
    change({ weatherSource })
  }
  return (
    <Frame title="个人设置">
      <Heading title="阅读设置" />
      <View style={wrap}>
        {themes.map((t, i) => (
          <Btn key={i} text={t.name} active={s.theme === i} onPress={() => change({ theme: i })} />
        ))}
      </View>
      <View style={wrap}>
        {[16, 18, 20, 22].map((n, i) => (
          <Btn key={n} text={n + ' pt'} active={s.size === i} onPress={() => change({ size: i })} />
        ))}
        <Btn text={s.trad ? '繁體中文' : '简体中文'} onPress={() => change({ trad: !s.trad })} />
      </View>
      <Heading title="天光与天气" />
      <T muted size={14}>
        选设备定位会请求系统权限，网络估位通过 GeoJS 判断城市。天气查询向 Open-Meteo
        发送约到一位小数的坐标。晴雪雨风为手动预览。
      </T>
      <View style={wrap}>
        {conditions.map(([id, label]) => (
          <Btn key={id} text={label} active={s.weatherSource === id} onPress={() => void choose(id)} />
        ))}
      </View>
      {!!message && <T>{message}</T>}
      <Heading title="动作与反馈" />
      <View style={wrap}>
        <Btn
          text={s.haptics ? '触感开启' : '触感关闭'}
          active={s.haptics}
          onPress={() => change({ haptics: !s.haptics })}
        />
        <Btn text={s.lightTouch ? '轻柔' : '标准'} onPress={() => change({ lightTouch: !s.lightTouch })} />
        <Btn
          text={s.prefersStill ? '减少动态效果' : '动态效果开启'}
          onPress={() => change({ prefersStill: !s.prefersStill })}
        />
      </View>
      <T muted size={13}>
        触感需要设备支持。无马达的平板仅显示动画。
      </T>
      <Heading title="本机资料" />
      <Field placeholder="设备名" value={name} onChange={set} />
      <Btn text="保存设备名" disabled={!name.trim()} onPress={() => change({ deviceLabel: name.trim() })} />
      <Btn icon="archive" text="迁移资料" onPress={() => go('transfer')} />
      <Heading title="期刊数据" />
      <T>
        {status} · {volumes.length} 期
      </T>
      <Btn
        text={s.preferOffline ? '仅随包期刊' : '优先联网读取'}
        onPress={() => change({ preferOffline: !s.preferOffline })}
      />
      <Heading title="账号" />
      <Btn icon="user" text={user ? '我的账号' : '用户登录'} onPress={() => go('login')} />
    </Frame>
  )
}
