import { useEffect, useRef } from 'react'
import { EditorView, keymap } from '@codemirror/view'
import { EditorState } from '@codemirror/state'
import { indentWithTab } from '@codemirror/commands'
import { basicSetup } from 'codemirror'
import { sql } from '@codemirror/lang-sql'
import { markdown } from '@codemirror/lang-markdown'
import { javascript } from '@codemirror/lang-javascript'
import { oneDark } from '@codemirror/theme-one-dark'
import type { ViewUpdate } from '@codemirror/view'

type Language = 'sql' | 'markdown' | 'javascript'

interface CodeEditorProps {
  value: string
  onChange?: (value: string) => void
  language: Language
  readOnly?: boolean
  /** Ctrl/Cmd+Enter — typically "run query" */
  onRun?: () => void
  /** Ctrl/Cmd+S — typically "save" */
  onSave?: () => void
  className?: string
}

function langExtension(lang: Language) {
  switch (lang) {
    case 'sql':        return sql()
    case 'markdown':   return markdown()
    case 'javascript': return javascript()
  }
}

// Transparent bg so the editor inherits the container colour; one-dark handles syntax tokens.
const appTheme = EditorView.theme({
  '&': { background: 'transparent !important', height: '100%' },
  '.cm-editor': { background: 'transparent !important' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono", "Fira Mono", ui-monospace, monospace', fontSize: '12px', lineHeight: '1.6' },
  '.cm-content': { padding: '12px 16px', caretColor: '#7dd3fc' },
  '.cm-focused': { outline: 'none !important' },
  '.cm-gutters': { background: 'transparent !important', border: 'none', borderRight: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.18)', paddingRight: '8px', minWidth: '36px' },
  '.cm-activeLineGutter': { background: 'transparent !important' },
  '.cm-activeLine': { background: 'rgba(255,255,255,0.03) !important' },
  '.cm-selectionBackground': { background: 'rgba(125,211,252,0.15) !important' },
  '&.cm-focused .cm-selectionBackground': { background: 'rgba(125,211,252,0.2) !important' },
  '.cm-cursor': { borderLeftColor: '#7dd3fc' },
})

export default function CodeEditor({
  value,
  onChange,
  language,
  readOnly = false,
  onRun,
  onSave,
  className,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)

  // Keep callbacks stable — update refs so keymap closures always see latest version
  const onRunRef = useRef(onRun)
  const onSaveRef = useRef(onSave)
  useEffect(() => { onRunRef.current = onRun }, [onRun])
  useEffect(() => { onSaveRef.current = onSave }, [onSave])

  // Create/destroy editor when language or readOnly changes
  useEffect(() => {
    if (!containerRef.current) return

    const extensions = [
      basicSetup,
      keymap.of([
        indentWithTab,
        { key: 'Ctrl-Enter', mac: 'Cmd-Enter', run: () => { onRunRef.current?.(); return true } },
        { key: 'Ctrl-s',     mac: 'Cmd-s',     run: () => { onSaveRef.current?.(); return true } },
      ]),
      langExtension(language),
      oneDark,
      appTheme,
      EditorState.readOnly.of(readOnly),
      ...(onChange
        ? [EditorView.updateListener.of((u: ViewUpdate) => {
            if (u.docChanged) onChange(u.state.doc.toString())
          })]
        : []),
    ]

    const view = new EditorView({
      state: EditorState.create({ doc: value, extensions }),
      parent: containerRef.current,
    })

    viewRef.current = view
    return () => { view.destroy(); viewRef.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, readOnly])

  // Sync external value changes (e.g. loading a different document)
  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    const current = view.state.doc.toString()
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value } })
    }
  }, [value])

  return <div ref={containerRef} className={className} />
}
