import coastLicense from '../generated/coastLicense'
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
      <Heading title="可选登录" />
      <T>
        登录时，账号服务会接收所选服务提供的身份标识、邮箱和可用的个人资料。邮箱登录还会将邮箱地址交给邮件服务发送验证码。登录凭证仅用于本次会话。退出账号不会清除本机阅读资料。
      </T>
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
      <Heading title="地图数据" />
      <T plain size={13}>
        Natural Earth · world-atlas 2
      </T>
      <T plain size={13}>
        {coastLicense}
      </T>
    </Frame>
  )
}
