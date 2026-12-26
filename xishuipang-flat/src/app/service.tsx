import React from 'react'
import { Linking } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { news } from '../magazine'
import { Frame, T, Pic, Btn, Rule } from '../ui'
export default function Service() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const item = news.find((s) => s.id === id) || news[0]
  return (
    <Frame title="多伦多华人福音堂">
      <Pic name={item.art} fit="contain" ratio={2.16} />
      <T title size={28}>
        {item.title}
      </T>
      <T muted>{item.info}</T>
      {!!item.address && <T>{item.address}</T>}
      {item.rows.map(([name, time, desc], i) => (
        <React.Fragment key={i}>
          <Rule />
          <T title size={19}>
            {name}　{time}
          </T>
          <T muted>{desc}</T>
        </React.Fragment>
      ))}
      <Btn
        icon="external-link"
        text="在教会官网查看详情"
        solid
        onPress={() => void Linking.openURL(item.href)}
      />
    </Frame>
  )
}
