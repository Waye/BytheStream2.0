import React from 'react'
import { legal, privacy } from '../generated/edition.json'
import { Frame, T, Heading, Pic } from '../ui'
export default function About() {
  return (
    <Frame title="关于溪水旁">
      <Pic name="church" fit="contain" ratio={2.1} />
      <T title size={28}>
        溪水旁 · By the Stream
      </T>
      <T>多伦多华人福音堂教会杂志</T>
      {privacy.map((s) => (
        <React.Fragment key={s.title}>
          <Heading title={s.title} />
          <T>{s.body}</T>
        </React.Fragment>
      ))}
      <Heading title="法律声明" />
      {legal.flat().map((line, i) => (
        <T key={i}>{line}</T>
      ))}
    </Frame>
  )
}
