import React from 'react'
import { View, ScrollView } from 'react-native'
import { T, Tap, Pic, Heading, Rule, Panel, Btn, row, flex, go } from './ui'
import { news, ArticleRow } from './magazine'
import { usePrefs, useSession } from './personal/state'
import { resolve } from './data'
import { useAccount, checkSession } from './account'
export function Profile() {
  const user = useAccount((s) => s.user)
  const visible = useSession((s) => s.tab === 4)
  React.useEffect(() => { if (visible) void checkSession() }, [visible])
  const device = usePrefs((s) => s.deviceLabel),
    fav = usePrefs((s) => s.fav),
    notes = usePrefs((s) => s.notes.length)
  return (
    <ScrollView>
      <Panel>
        <Pic name="bus" fit="contain" ratio={2.1} />
        <View style={row}>
          <View style={{ width: 62 }}>
            <Pic source={require('../assets/stream-icon.png')} ratio={1} />
          </View>
          <View style={flex}>
            <T title size={23} lines={1} plain={!!user}>
              {user?.name || user?.email || '溪畔读者'}
            </T>
            <T muted size={14}>{user?.provider || '本机访客'} · {device}</T>
          </View>
          <Btn solid={!user} text={user ? '我的账号' : '登录'} onPress={() => go('login')} />
        </View>
        <View style={{ gap: 4 }}>
          <Rule />
          <Tap onPress={() => go('favorites')}>
            <T size={18} style={{ paddingVertical: 12 }}>
              我的收藏　{fav.length}　→
            </T>
          </Tap>
          <Rule />
          <Tap onPress={() => go('notes')}>
            <T size={18} style={{ paddingVertical: 12 }}>
              读经笔记　{notes}　→
            </T>
          </Tap>
          <Rule />
          <View style={row}>
            <Btn icon="sliders" text="个人设置" onPress={() => go('settings')} />
            <Btn icon="archive" text="迁移资料" onPress={() => go('transfer')} />
          </View>
        </View>
        {!!fav.length && (
          <>
            <Heading title="最近收藏" action="全部" onPress={() => go('favorites')} />
            {fav.slice(0, 3).map((id) => (
              <ArticleRow item={resolve(id)} key={id} />
            ))}
          </>
        )}
        <Heading title="多伦多华人福音堂" />
        {news.map((s) => (
          <Tap key={s.id} onPress={() => go('service', { id: s.id })}>
            <Rule />
            <View style={[row, { paddingTop: 14 }]}>
              <T title style={flex}>
                {s.title}
              </T>
              <T muted>→</T>
            </View>
          </Tap>
        ))}
        <Btn text="关于溪水旁 · 隐私与声明" onPress={() => go('about')} />
      </Panel>
    </ScrollView>
  )
}
