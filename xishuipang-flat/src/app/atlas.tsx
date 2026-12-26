import React, { useMemo, useState } from 'react'
import { View } from 'react-native'
import { books } from '../../lib/scripture/catalog'
import { usePrefs } from '../personal/state'
import { Frame, T, Btn, Tap, Rule, wrap, orange, row, flex, jump } from '../ui'
import { atlasEvents as events, atlasPlaces, atlasEras } from '../generated/atlas.json'
import { Earth } from '../Earth'
const places: Record<string, number[]> = atlasPlaces
function Globe({ route }: { route: string[] }) {
  const [world, zoom] = useState(false)
  const html = useMemo(() => {
    const { js } = require('../generated/globe.json') as { js: string }
    const points = JSON.stringify(route.map((n) => places[n]))
    const names = JSON.stringify(route).replace(/</g, '\\u003c')
    return (
      '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'"><style>*{touch-action:none}body{margin:0;background:#0a2333;color:#fff0dd;overflow:hidden}</style></head><body>此设备无法显示三维地图，请查看下方路线。<script>const ROUTE=' +
      points +
      ',LABELS=' +
      names +
      ',OVERVIEW=' +
      world +
      ';' +
      js.replace(/<\/script/gi, '<\\/script') +
      '</script></body></html>'
    )
  }, [route, world])
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: 375 }}>
        <Earth html={html} />
      </View>
      {route.length > 0 && (
        <Btn
          text={world ? '聚焦路线' : '查看全球'}
          icon={world ? 'zoom-in' : 'zoom-out'}
          onPress={() => zoom(!world)}
        />
      )}
    </View>
  )
}
export default function Atlas() {
  const b = usePrefs((s) => s.book),
    c = usePrefs((s) => s.chapter)
  const nearby = events
    .filter((e) => e.ref[0] === b)
    .sort((a, d) => Math.abs(a.ref[1] - c) - Math.abs(d.ref[1] - c))[0]
  const [event, select] = useState(nearby || events[2]),
    [show, set] = useState(true)
  const [book, chapter, v, last] = event.ref
  return (
    <Frame
      title="圣经时空"
      tools={<Btn icon="globe" text={show ? '收起地图' : '地图'} onPress={() => set(!show)} />}
    >
      <View style={wrap}>
        {atlasEras.map((era, i) => (
          <Btn
            key={era}
            text={era}
            active={i === event.era}
            onPress={() => select(events.find((e) => e.era === i)!)}
          />
        ))}
      </View>
      <T tint={orange} bold>
        {event.date}
      </T>
      <T title size={27}>
        {event.title}
      </T>
      {show && <Globe key={event.i} route={event.route} />}
      <T bold>{event.route.join(' → ') || '此段没有可靠的地理定位'}</T>
      <T muted size={13}>
        拖动地球，双指或滚轮缩放。标记采用现代近似坐标，连线仅示先后顺序。海岸线来自 Natural Earth。
      </T>
      <T>{event.body}</T>
      <Btn
        text={books[book - 1] + ' ' + chapter + ':' + v + (last ? '–' + last : '')}
        icon="book-open"
        solid
        onPress={() => jump(book, chapter, v)}
      />
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Btn
          icon="arrow-left"
          text="上一事件"
          disabled={!event.i}
          onPress={() => select(events[event.i - 1])}
        />
        <T muted>
          {event.i + 1} / {events.length}
        </T>
        <Btn
          icon="arrow-right"
          text="下一事件"
          disabled={event.i === events.length - 1}
          onPress={() => select(events[event.i + 1])}
        />
      </View>
      {events
        .filter((e) => e.era === event.era)
        .map((e) => (
          <Tap key={e.i} onPress={() => select(e)}>
            <Rule />
            <View style={[row, { paddingVertical: 14 }]}>
              <T muted size={13} style={flex}>
                {e.date}
              </T>
              <T title tint={e === event ? orange : undefined}>
                {e.title}
              </T>
            </View>
          </Tap>
        ))}
    </Frame>
  )
}
