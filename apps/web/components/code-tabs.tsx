'use client'

import {
  Children,
  type ReactNode,
  isValidElement,
  useSyncExternalStore,
} from 'react'

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@repo/ui/components/tabs'

const LABELS: Record<string, string> = {
  ts: 'TypeScript',
  typescript: 'TypeScript',
  js: 'JavaScript',
  javascript: 'JavaScript',
  go: 'Go',
  rust: 'Rust',
  java: 'Java',
  python: 'Python',
  kotlin: 'Kotlin',
  csharp: 'C#',
  cpp: 'C++',
  php: 'PHP',
  ruby: 'Ruby',
}

/** The language picked last applies to every tab group, across lessons. */
const KEY = 'code-tabs-lang'
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const readLang = () => localStorage.getItem(KEY)
const pickLang = (lang: string) => {
  localStorage.setItem(KEY, lang)
  listeners.forEach((fn) => fn())
}

/** One example in several languages: a tab per fenced block, `langs[i]` labels `children[i]`. */
export function CodeTabs({
  langs,
  children,
}: {
  langs: string[]
  children: ReactNode
}) {
  const stored = useSyncExternalStore(subscribe, readLang, () => null)
  const blocks = Children.toArray(children).filter(isValidElement)
  const value = stored && langs.includes(stored) ? stored : langs[0]
  return (
    <Tabs
      value={value}
      onValueChange={(v) => pickLang(String(v))}
      className="min-w-0"
    >
      <TabsList>
        {langs.map((lang) => (
          <TabsTrigger key={lang} value={lang} className="px-3">
            {LABELS[lang] ?? lang}
          </TabsTrigger>
        ))}
      </TabsList>
      {blocks.map((block, i) => (
        <TabsContent key={langs[i]} value={langs[i]} className="min-w-0">
          {block}
        </TabsContent>
      ))}
    </Tabs>
  )
}

type MdNode = {
  type: string
  lang?: string | null
  meta?: string | null
  children?: MdNode[]
  data?: Record<string, unknown>
}

const isTab = (n: MdNode) =>
  n.type === 'code' && !!n.lang && /(^|\s)tab(\s|$)/.test(n.meta ?? '')

/**
 * Remark plugin: adjacent fenced blocks marked `tab` (```go tab) become one tab group.
 * Opt-in, because many lessons put a code block next to a shell command on purpose.
 */
export function remarkCodeTabs() {
  const walk = (node: MdNode) => {
    if (!node.children) return
    const out: (MdNode | MdNode[])[] = []
    for (const child of node.children) {
      walk(child)
      const last = out.at(-1)
      if (isTab(child) && Array.isArray(last)) last.push(child)
      else out.push(isTab(child) ? [child] : child)
    }
    node.children = out.map((n) =>
      !Array.isArray(n)
        ? n
        : n.length === 1 && n[0]
          ? n[0]
          : {
              type: 'codeTabs',
              children: n,
              data: {
                hName: 'div',
                hProperties: {
                  dataCodeTabs: n.map((c) => c.lang).join(' '),
                },
              },
            },
    )
  }
  return walk
}
