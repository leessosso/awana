const URL_PATTERN = /https?:\/\/[^\s]+/g

function splitTrailingPunctuation(raw: string) {
  const trailing = /[),.\]]+$/.exec(raw)
  if (!trailing) return { url: raw, rest: '' }
  return {
    url: raw.slice(0, -trailing[0].length),
    rest: trailing[0],
  }
}

export function PostBody({ text }: { text: string }) {
  const nodes: React.ReactNode[] = []
  let last = 0

  for (const match of text.matchAll(URL_PATTERN)) {
    const index = match.index ?? 0
    if (index > last) nodes.push(text.slice(last, index))
    const { url, rest } = splitTrailingPunctuation(match[0])
    nodes.push(
      <a
        key={`${index}-${url}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-primary underline underline-offset-2"
      >
        {url}
      </a>,
    )
    if (rest) nodes.push(rest)
    last = index + match[0].length
  }

  if (last < text.length) nodes.push(text.slice(last))

  return (
    <p className="whitespace-pre-wrap break-words text-sm leading-7">{nodes}</p>
  )
}
