import React from 'react'
import { useLocalSearchParams } from 'expo-router'
import { Frame } from '../ui'
import { Lists } from '../listen'
export default function Screen() {
  const { track } = useLocalSearchParams<{ track?: string }>()
  return (
    <Frame title="我的歌单">
      <Lists target={track} />
    </Frame>
  )
}
