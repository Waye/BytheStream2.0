import type { ContentItem } from '../lib/store'

export type Item = ContentItem & { durationSeconds?: number; date?: string; ref?: string }
export type Raw = Omit<Item, 'volume'> & { volume: number | string }
export const imageTag = (line: string) =>
  line.trim().match(/^<([^,>]+\.(?:jpg|jpeg|png|gif|webp))\s*(?:,\s*([^>]*))?>/i)
export function normalize(raw: Raw): Item {
  const volume = +raw.volume,
    slug = raw.slug || raw.id.split(':').pop()!,
    content = raw.content?.slice()
  const a = {
    ...raw,
    id: volume + ':' + slug.replace(/_t$/, '_s'),
    volume,
    slug,
    content,
    title: raw.title || slug,
    author: raw.author || '',
    category: (raw.category || '未分类').trim(),
    mins: raw.mins || Math.max(1, Math.ceil((content?.length || 0) / 4)),
    firstImage: raw.firstImage || content?.map(imageTag).find(Boolean)?.[1] || null,
  }
  if (
    (/_prayer_|_questions?_/.test(slug) &&
      /^(我们|亲爱|慈爱|主啊|全能|[2２][.、．])|[！!，。？]$/.test(a.author)) ||
    slug.includes('_invitation_')
  ) {
    if (a.author && a.author !== '佚名') content?.unshift(a.author)
    if (!slug.includes('_prayer_')) {
      if (a.title !== a.category) content?.unshift(a.title)
      a.title = a.category
    }
    a.author = ''
  } else if (a.category.includes('封面') && a.author.length > 24) {
    content?.unshift(a.author)
    a.author = a.title
    a.title = a.category
  }
  return a
}
