import React, { useState, useRef, useMemo, useEffect } from 'react'
import { ScrollView, View, Share, Platform } from 'react-native'
import { Asset } from 'expo-asset'
import * as FS from 'expo-file-system'
import { useAppStore as player } from '../lib/store'
import { books, chapters, chapter, parseChapter } from '../lib/scripture/catalog'
import { cacheBooks } from '../lib/scripture/bookCache'
import { loadBook } from '../lib/scripture/text'
import { at, pair, cues, Pair } from '../lib/scripture/sync'
import { useDownloads } from '../lib/scripture/storage'
import { seek } from '../lib/playback/engine'
import { traditional } from './generated/traditional'
import { change, usePrefs, useSession, session, uid, prefs } from './personal/state'
import { Mark, Note } from './personal/model'
import { T, Btn, Heading, Rule, Panel, Field, Tap, row, flex, wrap, color, orange, go, jump } from './ui'
import { ListenButton, Download, collect } from './listen'

const versions = ['和合本 · 简', '和合本 · 繁', 'ASV 1901', '文理和合 · 在线', 'WEB · 在线']
const labels = (b: number, c: number, v: number) => books[b - 1] + ' ' + c + ':' + v
export function share(text: string) {
  if (Platform.OS === 'web' && !navigator.share) void navigator.clipboard?.writeText(text).catch(() => {})
  else void Share.share({ message: text }).catch(() => {})
}
const traditionalText = cacheBooks(readTraditional, 2)
async function readTraditional(b: number) {
  const asset = Asset.fromModule(traditional[b - 1])
  if (Platform.OS === 'web') {
    const r = await fetch(asset.uri)
    if (!r.ok) throw Error()
    return (await r.json()) as string[][]
  }
  const { localUri } = await asset.downloadAsync()
  if (!localUri) throw Error()
  return JSON.parse(await FS.readAsStringAsync(localUri)) as string[][]
}
function useRows(b: number, c: number, version: number, parallel: boolean, trad: boolean) {
  const [rows, set] = useState<Pair[]>([]),
    [error, fail] = useState('')
  useEffect(() => {
    const ctrl = new AbortController()
    let ok = true
    set([])
    fail('')
    const timeout = setTimeout(() => ctrl.abort(), 12000)
    async function read() {
      const [cn, en] = await loadBook(b)
      const zh = (parallel ? trad : version === 1) ? await traditionalText(b) : cn
      const lines = pair(zh[c - 1], en[c - 1], b, c)
      if (!parallel && version >= 3) {
        try {
          const r = await fetch(
            'https://api.getbible.net/v2/' + (version === 3 ? 'chiunl' : 'web') + '/' + b + '/' + c + '.json',
            { signal: ctrl.signal, credentials: 'omit' },
          )
          if (!r.ok) throw Error()
          const values: { verse: number; text: string }[] = (await r.json()).verses
          if (!values.length) throw Error()
          const result = values.map((x) => ({
            v: +x.verse,
            zh: version === 3 ? x.text : '',
            en: version === 4 ? x.text : '',
          }))
          if (ok) set(result)
          return
        } catch {
          if (ok) fail('在线译本暂不可用，显示离线和合本。')
        }
      }
      if (ok) set(lines)
    }
    read()
      .finally(() => clearTimeout(timeout))
      .catch(() => {
        if (ok) fail('书卷加载失败，请重新选择章节。')
      })
    return () => {
      ok = false
      clearTimeout(timeout)
      ctrl.abort()
    }
  }, [b, c, version, parallel, trad])
  return { rows, error }
}
export function NoteCard({ note, inline = false }: { note: Note; inline?: boolean }) {
  const [edit, setEdit] = useState(false),
    [text, set] = useState(note.body),
    [confirm, ask] = useState(false)
  const label = labels(note.b, note.c, note.v)
  return (
    <View style={{ gap: 8 }}>
      <Rule />
      {!inline && (
        <Tap onPress={() => jump(note.b, note.c, note.v)}>
          <T title size={19}>
            {label}　→
          </T>
          <T muted>{note.quote}</T>
        </Tap>
      )}
      <T muted size={12}>
        {note.device} · {new Date(note.ts).toLocaleString()} · {note.version}
      </T>
      {edit ? <Field multiline value={text} onChange={set} placeholder="读经感悟" /> : <T>{note.body}</T>}
      <View style={wrap}>
        <Btn
          icon="edit-3"
          text={edit ? '保存' : '编辑'}
          disabled={edit && !text.trim()}
          onPress={() => {
            if (edit)
              change((p) => ({
                notes: p.notes.map((n) => (n.id === note.id ? { ...n, body: text.trim() } : n)),
              }))
            setEdit(!edit)
          }}
        />
        <Btn icon="share" text="分享" onPress={() => share(label + '\n' + note.quote + '\n' + note.body)} />
        <Btn
          icon="trash-2"
          text={confirm ? '确认删除' : '删除'}
          onPress={() =>
            confirm ? change((p) => ({ notes: p.notes.filter((n) => n.id !== note.id) })) : ask(true)
          }
        />
        {confirm && <Btn text="取消" onPress={() => ask(false)} />}
      </View>
    </View>
  )
}
function Annotate({
  b,
  c,
  v,
  quote,
  version,
}: {
  b: number
  c: number
  v: number
  quote: string
  version: string
}) {
  const key = [b, c, v].join('.'),
    [text, set] = useState('')
  const m = usePrefs((s) => s.marks[key]),
    notes = usePrefs((s) => s.notes).filter((n) => n.key === key)
  function mark(k: 'line' | 'highlight') {
    const marks = { ...prefs().marks }
    const next = { line: !!m?.line, highlight: !!m?.highlight, [k]: !m?.[k] }
    if (next.line || next.highlight) marks[key] = next
    else delete marks[key]
    change({ marks })
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={wrap}>
        <Btn text="划线" icon="underline" active={m?.line} onPress={() => mark('line')} />
        <Btn text="高亮" icon="sun" active={m?.highlight} onPress={() => mark('highlight')} />
        <Btn
          text="分享"
          icon="share"
          onPress={() => share(labels(b, c, v) + ' · ' + version + '\n' + quote)}
        />
      </View>
      <Field multiline value={text} onChange={set} placeholder="写下这一节的感悟…" />
      <Btn
        text="新增本机笔记"
        icon="plus"
        disabled={!text.trim()}
        onPress={() => {
          change((s) => ({
            notes: [
              {
                key,
                id: uid(),
                b,
                c,
                v,
                version,
                device: s.deviceLabel,
                quote,
                body: text.trim(),
                ts: Date.now(),
              },
              ...s.notes,
            ],
          }))
          set('')
        }}
      />
      {notes.map((n) => (
        <NoteCard note={n} inline key={n.id} />
      ))}
    </View>
  )
}
const Verse = React.memo(function Verse({
  number,
  zh,
  en,
  size,
  m,
  selected,
  reading,
  parallel,
  hasNote,
  measure,
  onSelect,
  children,
}: {
  number: number
  zh: string
  en: string
  size: number
  m?: Mark
  selected: boolean
  reading: boolean
  parallel: boolean
  hasNote: boolean
  measure: (v: number, y: number) => void
  onSelect: (v: number) => void
  children?: React.ReactNode
}) {
  const palette = color()
  const style = {
    textDecorationLine: m?.line ? ('underline' as const) : ('none' as const),
    lineHeight: Math.round(size * 1.8),
  }
  return (
    <View
      onLayout={(e) => {
        measure(number, e.nativeEvent.layout.y)
      }}
      style={{ paddingVertical: 10 }}
    >
      <Tap
        onPress={() => {
          onSelect(number)
        }}
      >
        <View
          style={[
            row,
            {
              alignItems: 'flex-start',
              paddingVertical: 9,
              paddingHorizontal: 5,
              backgroundColor: m?.highlight ? '#e8aa414a' : reading ? '#f5613826' : 'transparent',
              borderLeftWidth: 3,
              borderColor: selected || reading ? orange : 'transparent',
            },
          ]}
        >
          <T size={13} tint={palette.accent} style={{ width: 30 }}>
            {number}
            {hasNote ? ' •' : ''}
          </T>
          <View style={[flex, { gap: 5 }]}>
            {!!zh && (
              <T plain size={size} bold={reading} style={style}>
                {zh}
              </T>
            )}
            {!!en && (
              <T plain muted={parallel && !reading} size={size - 1} style={style}>
                {en}
              </T>
            )}
          </View>
        </View>
      </Tap>

      {children}
    </View>
  )
})

export function Bible() {
  const b = usePrefs((s) => s.book),
    c = usePrefs((s) => s.chapter),
    v = usePrefs((s) => s.verse),
    voice = usePrefs((s) => s.voice)
  const parallel = usePrefs((s) => s.parallel),
    trad = usePrefs((s) => s.trad),
    version = usePrefs((s) => s.version)
  const follow = usePrefs((s) => s.follow),
    marks = usePrefs((s) => s.marks),
    notes = usePrefs((s) => s.notes)
  const size = usePrefs((s) => 16 + 2 * s.size),
    focus = useSession((s) => s.focus),
    active = useSession((s) => s.tab === 3)
  const [annotate, open] = useState(0),
    [manual, pause] = useState(false),
    [picker, pick] = useState(0)
  const { rows, error } = useRows(b, c, version, parallel, trad)
  const track = useMemo(() => chapter(b, c, voice), [b, c, voice]),
    trackId = player((s) => s.queue[s.currentIdx]?.id || '')
  const playing = parseChapter(trackId),
    matching = playing?.b === b && playing?.c === c
  const times = useMemo(() => cues(rows, playing?.voice || voice), [rows, voice, playing?.voice])
  const spoken = player((s) => (active && matching ? at(times, s.audioPosition, s.audioDuration) : 0))
  const scroller = useRef<ScrollView>(null),
    offsets = useRef<Record<number, number>>({}),
    panel = useRef(0)
  const palette = color(),
    message = useDownloads((s) => s.message)
  const [anchor, anchorAt] = useState(0)
  const auto = spoken && follow && !manual && !anchor
  const target = anchor || (auto ? spoken : v)
  const noteKeys = useMemo(() => new Set(notes.map((n) => n.key)), [notes])
  const onSelect = React.useCallback((n: number) => {
    anchorAt(0)
    pause(true)
    open((old) => (old === n ? 0 : n))
    change({ verse: n })
  }, [])
  const layout = useRef({ target, manual, scroll })
  React.useLayoutEffect(() => {
    layout.current = { target, manual, scroll }
  })
  const measure = React.useCallback((n: number, y: number) => {
    offsets.current[n] = y
    const { target, manual, scroll } = layout.current
    if (!manual && n === target && n > 1) scroll(n)
  }, [])
  function scroll(n: number) {
    if (active && offsets.current[n] !== undefined)
      scroller.current?.scrollTo({
        y: Math.max(0, offsets.current[n] + panel.current - 96),
        animated: !!spoken && !prefs().prefersStill,
      })
  }
  useEffect(() => {
    open(0)
    pick(0)
    pause(false)
    offsets.current = {}
    scroller.current?.scrollTo({ y: 0, animated: false })
  }, [b, c])
  useEffect(() => {
    open(0)
    pause(false)
    const verse = prefs().verse
    if (focus) anchorAt(verse)
    scroll(verse)
  }, [focus])
  useEffect(() => {
    if (spoken) anchorAt(0)
  }, [spoken])
  useEffect(() => {
    if (active && !manual) scroll(target)
  }, [target, rows, active, focus, follow, manual])
  useEffect(() => {
    if (active && auto && prefs().verse !== spoken) change({ verse: spoken })
  }, [active, spoken, auto])
  const prev = () => (c > 1 ? jump(b, c - 1) : b > 1 ? jump(b - 1, chapters(b - 1)) : undefined)
  const next = () => (c < chapters(b) ? jump(b, c + 1) : b < 66 ? jump(b + 1, 1) : undefined)
  const showEnglish = version === 2 || (version === 4 && !error)
  return (
    <View style={flex}>
      <View
        style={[
          row,
          {
            width: '100%',
            alignSelf: 'center',
            maxWidth: 790,
            paddingHorizontal: 13,
            justifyContent: 'space-between',
            gap: 2,
          },
        ]}
      >
        <Btn icon="chevron-left" label="上一章" onPress={prev} disabled={c === 1 && b === 1} />
        <Btn text={books[b - 1] + ' ' + c} icon="chevron-down" onPress={() => go('books')} />
        <Btn icon="chevron-right" label="下一章" onPress={next} disabled={b === 66 && c === chapters(66)} />
        <Btn icon="globe" label="圣经时空" onPress={() => go('atlas')} />
        <Btn icon="edit-3" label="笔记" onPress={() => go('notes')} />
      </View>
      {matching && !!spoken && (
        <View style={[row, { alignSelf: 'center' }]}>
          <Btn
            text={follow && !manual ? '暂停跟读' : '返回跟读'}
            active={!manual && follow}
            onPress={() => {
              anchorAt(0)
              open(0)
              pause(false)
              change({ follow: manual || !follow })
              if (manual) scroll(spoken)
            }}
          />
          <T muted size={12}>
            第 {spoken} 节 · 估算时间
          </T>
        </View>
      )}
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => pause(true)}
        onTouchStart={() => {
          if (spoken) pause(true)
        }}
      >
        <Panel>
          <View style={wrap}>
            <Btn
              text={parallel ? '中英对照' : versions[version]}
              icon="book-open"
              onPress={() => pick(picker ? 0 : 1)}
            />
            <Btn
              text={voice === 'zh' ? '国语' : 'English'}
              icon="headphones"
              onPress={() => change({ voice: voice === 'zh' ? 'en' : 'zh' })}
            />
            <ListenButton track={track} solid />
            <Download id={track.id} />
            <Btn label="收藏本章" icon="plus-circle" onPress={() => collect(track.id)} />
          </View>
          {!!picker && (
            <View style={wrap}>
              <Btn
                text="中英对照"
                active={parallel}
                onPress={() => {
                  change({ parallel: true })
                  pick(0)
                }}
              />
              {versions.map((name, i) => (
                <Btn
                  key={name}
                  active={!parallel && i === version}
                  text={name}
                  onPress={() => {
                    change({ parallel: false, version: i })
                    pick(0)
                  }}
                />
              ))}
            </View>
          )}
          <T muted size={13}>
            {voice === 'en' ? '英语录音为 WEB，离线英文经文为 ASV。' : '国语录音 · 和合本'}
            　点经文可标记和写笔记
          </T>
          {!!message && <T muted>{message}</T>}
          {!!error && <T tint={palette.accent}>{error}</T>}
          {!rows.length && !error && <T muted>正在打开书卷…</T>}
          <View
            onLayout={(e) => {
              panel.current = e.nativeEvent.layout.y
              if (!manual) scroll(target)
            }}
          >
            {rows.map((r) => {
              const key = [b, c, r.v].join('.')
              const zh = parallel || !showEnglish ? r.zh : ''
              const en = parallel || showEnglish ? r.en : ''
              return (
                <Verse
                  key={key}
                  number={r.v}
                  zh={zh}
                  en={en}
                  m={marks[key]}
                  selected={r.v === v}
                  reading={spoken === r.v}
                  size={size}
                  parallel={parallel}
                  hasNote={noteKeys.has(key)}
                  measure={measure}
                  onSelect={onSelect}
                >
                  {annotate === r.v && (
                    <>
                      {matching && (
                        <Btn
                          text="从此节听"
                          icon="play"
                          onPress={() => {
                            seek(
                              (times.find((t) => t.verse === r.v)?.start || 0) *
                                player.getState().audioDuration,
                            )
                            player.setState({ playing: true })
                            open(0)
                            pause(false)
                            change({ follow: true })
                          }}
                        />
                      )}
                      <Annotate
                        b={b}
                        c={c}
                        v={r.v}
                        version={parallel ? '和合本 / ASV' : versions[error ? 0 : version]}
                        quote={[zh, en].filter(Boolean).join('\n')}
                      />
                    </>
                  )}
                </Verse>
              )
            })}
          </View>
          <Btn text="下一章" icon="arrow-right" onPress={next} disabled={b === 66 && c === chapters(66)} />
        </Panel>
      </ScrollView>
    </View>
  )
}
