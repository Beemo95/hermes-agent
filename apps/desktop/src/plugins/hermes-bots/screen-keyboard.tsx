import { Button, Codicon, Tip } from '@hermes/plugin-sdk'
import { useRef } from 'react'

// A writable character before the caret lets Android delete even when no text is pending.
// Keep the IME's composing region intact until it commits, then discard the local text.
const seed = '\u200b'

function sendText(text: string, send: (keysym: number) => void) {
  for (const char of text.replace(/\r\n?/g, '\n')) {
    const point = char.codePointAt(0)!

    if (point === 10) {
      send(0xff0d)
    } else if (point === 9) {
      send(0xff09)
    } else if (point >= 0x20 && point !== 0x7f && !(point >= 0xd800 && point <= 0xdfff)) {
      // RFB uses X11 keysyms. noVNC emits the matching down/up pair for each call.
      send(point <= 0xff ? point : 0x01000000 | point)
    }
  }
}

export function ScreenKeyboard({
  disabled,
  label,
  paste,
  send
}: {
  disabled: boolean
  label: string
  paste: (text: string) => void
  send: (keysym: number) => void
}) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const composing = useRef(false)
  const commit = useRef<string | null>(null)

  function reset(field: HTMLTextAreaElement) {
    field.value = seed
    field.setSelectionRange(1, 1)
  }

  function active(field: HTMLTextAreaElement) {
    return !disabled && field === document.activeElement && !field.closest('[data-pane-hidden]')
  }

  return (
    <>
      <Tip label={label}>
        <Button
          aria-label={label}
          disabled={disabled}
          onClick={() => {
            // Do not defer focus: Chromium requires the original tap's user activation.
            editor.current?.focus({ preventScroll: true })
          }}
          size="sm"
          type="button"
          variant="ghost"
        >
          <Codicon name="record-keys" />
        </Button>
      </Tip>
      <textarea
        aria-label={label}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        className="pointer-events-none fixed top-0 left-0 size-px resize-none border-0 p-0 text-base opacity-0"
        data-remote-screen=""
        data-terminal=""
        defaultValue={seed}
        disabled={disabled}
        inputMode="text"
        onBlur={event => {
          composing.current = false
          commit.current = null
          reset(event.currentTarget)
        }}
        onCompositionEnd={event => {
          const field = event.currentTarget

          if (!composing.current || !active(field)) {
            return
          }

          composing.current = false
          sendText(event.data, send)
          reset(field)
          // Some Android IMEs also produce a trailing input for the same commit.
          commit.current = event.data
          setTimeout(() => {
            commit.current = null
          }, 0)
        }}
        onCompositionStart={() => {
          composing.current = true
          commit.current = null
        }}
        onFocus={event => reset(event.currentTarget)}
        onInput={event => {
          const input = event.nativeEvent as InputEvent
          const field = event.currentTarget

          if (!active(field) || composing.current || input.isComposing) {
            return
          }

          const value = field.value.startsWith(seed) ? field.value.slice(1) : field.value
          const text = input.data ?? value
          const duplicate = commit.current !== null && text === commit.current
          commit.current = null
          reset(field)

          if (input.inputType === 'deleteContentBackward') {
            send(0xff08)
          } else if (input.inputType === 'insertLineBreak' || input.inputType === 'insertParagraph') {
            send(0xff0d)
          } else if (!duplicate && input.inputType !== 'insertFromComposition') {
            sendText(text, send)
          }
        }}
        onKeyDown={event => {
          if (
            !active(event.currentTarget) ||
            composing.current ||
            event.nativeEvent.isComposing ||
            event.keyCode === 229
          ) {
            return
          }

          if (event.key === 'Enter' || event.key === 'Backspace') {
            event.preventDefault()
            send(event.key === 'Enter' ? 0xff0d : 0xff08)
          }
        }}
        onPaste={event => {
          event.preventDefault()
          if (active(event.currentTarget)) {
            paste(event.clipboardData.getData('text'))
          }
        }}
        ref={editor}
        rows={1}
        spellCheck={false}
        tabIndex={-1}
      />
    </>
  )
}
