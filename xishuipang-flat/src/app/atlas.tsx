import React, { useCallback, useMemo, useRef, useState } from 'react'
import { Keyboard, ScrollView, View, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { books } from '../../lib/scripture/catalog'
import { usePrefs } from '../personal/state'
import { T, Btn, Tap, Rule, Field, wrap, row, flex, jump, color, back, Paper, navy } from '../ui'
import { traditional } from '../data'
import { atlasEvents as events, atlasPlaces, atlasEras } from '../generated/atlas.json'
import { Earth } from '../Earth'
import type { AtlasCommand } from '../atlasBridge'

const names = Object.keys(atlasPlaces)
type Story = (typeof events)[number]
const inline = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
function Globe({ command, onPlace }: { command: AtlasCommand; onPlace: (name: string) => void }) {
  const trad = usePrefs((s) => s.trad)
  const still = usePrefs((s) => s.prefersStill)
  const { js } = require('../generated/globe.json') as { js: string }
  const html = useMemo(() => {
    const labels = Object.fromEntries(names.map((name) => [name, trad ? traditional(name) : name]))
    return `<!doctype html><html><head>
      <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
      <style>html,body,canvas{margin:0;width:100%;height:100%;overflow:hidden;overscroll-behavior:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
      canvas{display:block;cursor:grab;outline:none}body{background:#0a2333;color:#fff0dd}</style></head>
      <body>此设备无法显示三维地图，请查看事件行程。<script>
      const PLACES=${inline(atlasPlaces)}, LABELS=${inline(labels)}, STILL=${still};
      ${js.replace(/<\/script/gi, '<\\/script')}
      </script></body></html>`
  }, [trad, still, js])
  return <Earth html={html} command={command} onPlace={onPlace} />
}

export default function Atlas() {
  const b = usePrefs((s) => s.book),
    c = usePrefs((s) => s.chapter)
  const theme = color()
  const { width, height } = useWindowDimensions()
  const wide = width >= 850 || (width > height && width >= 560)
  const [event, select] = useState<Story>(
    () =>
      events
        .filter((e) => e.ref[0] === b)
        .sort((a, d) => Math.abs(a.ref[1] - c) - Math.abs(d.ref[1] - c))[0] || events[2],
  )
  const [show, setShow] = useState(true)
  const [expanded, expand] = useState(false)
  const [search, setSearch] = useState(false)
  const [query, setQuery] = useState('')
  const [place, setPlace] = useState('')
  const [command, send] = useState<AtlasCommand>({ action: 'route', route: event.route })
  const details = useRef<ScrollView>(null)
  const top = () => details.current?.scrollTo({ y: 0, animated: false })
  const [book, chapter, v, last] = event.ref
  const route = event.route
  const find = useCallback(
    (name: string) => {
      if (!names.includes(name)) return
      Keyboard.dismiss()
      setPlace(name)
      setSearch(true)
      setQuery('')
      setShow(true)
      expand(false)
      send({ action: 'focus', route, place: name })
      top()
    },
    [route],
  )
  function choose(story: Story) {
    Keyboard.dismiss()
    select(story)
    setPlace('')
    setSearch(false)
    setQuery('')
    send({ action: 'route', route: story.route })
    top()
  }
  function toggleSearch() {
    Keyboard.dismiss()
    setQuery('')
    setPlace('')
    setSearch(!search)
    expand(false)
    if (search) send({ action: 'route', route })
    top()
  }
  const matching = names.filter((n) => traditional(n).includes(traditional(query.trim())))
  function storyRow(e: Story) {
    return (
      <Tap key={e.i} onPress={() => choose(e)}>
        <Rule />
        <View style={[row, { paddingVertical: 14 }]}>
          <T muted size={13} style={{ width: '36%' }}>
            {e.date}
          </T>
          <T title style={flex} tint={e === event ? theme.accent : undefined}>
            {e.title}
          </T>
        </View>
      </Tap>
    )
  }
  return (
    <SafeAreaView style={[flex, { backgroundColor: theme.bg }]}>
      <View style={[row, { minHeight: 54, paddingHorizontal: 8, gap: 4 }]}>
        <Btn
          icon="arrow-left"
          label="返回"
          onPress={() => (expanded ? expand(false) : search ? toggleSearch() : back())}
        />
        <T title bold size={18} lines={1} style={flex}>
          圣经时空
        </T>
        <Btn icon={search ? 'x' : 'search'} text={search ? '返回事件' : '找地点'} onPress={toggleSearch} />
        <Btn
          icon={show ? 'list' : 'globe'}
          text={show ? '时间线' : '地图'}
          onPress={() => {
            if (show && search) toggleSearch()
            expand(false)
            setShow(!show)
            send(place && !show ? { action: 'focus', route, place } : { action: 'route', route })
          }}
        />
      </View>
      <View style={[flex, { flexDirection: wide ? 'row' : 'column', minHeight: 0 }]}>
        {show && (
          <View
            style={{
              flex: expanded ? 1 : wide ? 1.6 : 1.08,
              minHeight: 0,
              minWidth: 0,
              backgroundColor: navy,
            }}
          >
            <View style={[flex, { minHeight: 0, backgroundColor: '#0a2333' }]}>
              <Globe command={command} onPlace={find} />
            </View>
            <Paper dark>
              <View
                style={[
                  wrap,
                  { paddingHorizontal: 8, justifyContent: 'space-between', gap: 0, minHeight: 48 },
                ]}
              >
                <Btn text="全球" onPress={() => send({ action: 'world', route })} />
                <Btn
                  text={route.length > 1 ? '看行程' : '看地点'}
                  disabled={!route.length && !place}
                  onPress={() =>
                    send(
                      !route.length && place ? { action: 'focus', route, place } : { action: 'route', route },
                    )
                  }
                />
                <Btn icon="minus" label="缩小地图" onPress={() => send({ action: 'out', route })} />
                <Btn icon="plus" label="放大地图" onPress={() => send({ action: 'in', route })} />
                <Btn
                  icon={expanded ? 'minimize' : 'maximize'}
                  label={expanded ? '显示事件' : '展开地图'}
                  onPress={() => expand(!expanded)}
                />
              </View>
            </Paper>
          </View>
        )}
        <ScrollView
          ref={details}
          keyboardShouldPersistTaps="handled"
          style={[flex, { minHeight: 0, display: expanded ? 'none' : 'flex' }]}
          contentContainerStyle={{
            width: '100%',
            maxWidth: 780,
            alignSelf: 'center',
            paddingHorizontal: width < 600 ? 18 : 26,
            paddingTop: 16,
            paddingBottom: 44,
            gap: 12,
          }}
        >
          {search ? (
            <>
              {place ? (
                <>
                  <View style={row}>
                    <T title size={24} style={flex}>
                      {place}
                    </T>
                    <Btn
                      icon="search"
                      text="其他地点"
                      onPress={() => {
                        setPlace('')
                        top()
                      }}
                    />
                  </View>
                  <T muted>与此地相关的事件</T>
                  {events.filter((e) => e.route.includes(place)).map(storyRow)}
                </>
              ) : (
                <>
                  <Field placeholder="搜索地名" value={query} onChange={setQuery} />
                  {!matching.length && <T muted>未找到这个地点，请试试其他名字。</T>}
                  <View style={wrap}>
                    {matching.map((n) => (
                      <Btn key={n} text={n} active={route.includes(n)} onPress={() => find(n)} />
                    ))}
                  </View>
                </>
              )}
            </>
          ) : (
            <>
              <View style={[row, { gap: 4 }]}>
                <T bold tint={theme.accent} size={14} style={flex}>
                  {atlasEras[event.era]} · {event.date}
                </T>
                <Btn
                  icon="arrow-left"
                  label="上一事件"
                  disabled={!event.i}
                  onPress={() => choose(events[event.i - 1])}
                />
                <T size={13} muted>
                  {event.i + 1} / {events.length}
                </T>
                <Btn
                  icon="arrow-right"
                  label="下一事件"
                  disabled={event.i === events.length - 1}
                  onPress={() => choose(events[event.i + 1])}
                />
              </View>
              <T title size={25}>
                {event.title}
              </T>
              {route.length ? (
                <View style={[wrap, { gap: 2 }]}>
                  {route.map((name, i) => (
                    <View key={name} style={[row, { gap: 2 }]}>
                      {!!i && <T muted>→</T>}
                      <Btn text={name} icon={i === 0 ? 'map-pin' : undefined} onPress={() => find(name)} />
                    </View>
                  ))}
                </View>
              ) : (
                <T muted>此段没有可靠的地理定位</T>
              )}
              <T>{event.body}</T>
              <Btn
                text={books[book - 1] + ' ' + chapter + ':' + v + (last ? '–' + last : '')}
                icon="book-open"
                solid
                onPress={() => jump(book, chapter, v)}
              />
              <Rule />
              <T title size={19}>
                历史时间线
              </T>
              <View style={wrap}>
                {atlasEras.map((era, i) => (
                  <Btn
                    key={era}
                    text={era}
                    active={i === event.era}
                    onPress={() => choose(events.find((e) => e.era === i)!)}
                  />
                ))}
              </View>
              {events.filter((e) => e.era === event.era).map(storyRow)}
              <T muted size={13}>
                拖动地图，双指或滚轮缩放，双击空白处放大。点地名查看相关事件。标记采用现代近似坐标，连线仅示先后顺序。海岸线来自
                Natural Earth。
              </T>
            </>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  )
}
