import React, { useState } from 'react'
import * as Clipboard from 'expo-clipboard'
import { Frame, Heading, Field, T, Btn } from '../ui'
import { prefs, transfer, useSession } from '../personal/state'
import { decode, backup } from '../personal/model'
import { useAppStore as player } from '../../lib/store'
import { restoreQueue } from '../playback'
export default function Transfer() {
  const [input, set] = useState(''),
    [message, say] = useState(''),
    [confirm, ask] = useState(false)
  const playing = player((s) => s.playing)
  const [busy, lock] = useState(false)
  const error = useSession((s) => s.error)
  const preview = React.useMemo(() => {
    try {
      return decode(input, '旧设备')
    } catch {
      return null
    }
  }, [input])
  async function perform(raw?: string) {
    if (busy || player.getState().playing) return
    lock(true)
    try {
      const data = await transfer(raw)
      restoreQueue()
      say(
        '已保存 · ' +
          data.notes.length +
          ' 条笔记，' +
          data.fav.length +
          ' 篇收藏，' +
          data.playlists.length +
          ' 张自建歌单。',
      )
      ask(false)
      set('')
    } catch {
      say('本次操作失败，请检查备份或存储空间。')
    } finally {
      lock(false)
    }
  }
  return (
    <Frame title="迁移资料">
      <Heading title="从旧版导入" />
      <T>
        在更新后的旧版「关于溪水旁」选择「导出到新版溪水旁」，复制全文后在下方粘贴。旧 App
        继续保留。音频文件需要重新下载。
      </T>
      <T muted size={14}>
        合并时保留本机笔记、收藏、设备名、定位偏好和已有进度，阅读设置采用导入值。备份含私人文字，请勿发送到群聊。
      </T>
      {playing && <T>请先暂停播放，再导入或还原资料。</T>}
      <Field multiline placeholder="在此粘贴备份内容" value={input} onChange={set} />
      {preview ? (
        <T>
          {preview.notes.length} 条笔记 · {preview.fav.length} 篇收藏 · {preview.playlists.length} 张歌单
        </T>
      ) : input ? (
        <T>不是可识别的完整备份。</T>
      ) : null}
      <Btn
        text="备份当前资料并合并"
        solid
        disabled={playing || busy || !preview || !!error}
        onPress={() => void perform(input)}
      />
      {!!message && <T>{message}</T>}
      <Heading title="本机备份" />
      <Btn
        text="复制当前资料"
        icon="copy"
        onPress={() => {
          void Clipboard.setStringAsync(backup(prefs()))
            .then((ok) => say(ok ? '已复制，请妥善保管。' : '复制失败'))
            .catch(() => say('复制失败'))
        }}
      />
      <Btn
        text={confirm ? '再次点击确认还原' : '还原上次导入前的资料'}
        disabled={playing || busy || !!error}
        onPress={() => (confirm ? void perform() : ask(true))}
      />
    </Frame>
  )
}
