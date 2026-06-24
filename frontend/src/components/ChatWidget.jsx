import { useEffect, useRef, useState } from "react"
import { MessageCircle, Send, Sparkles, X } from "lucide-react"

import { streamChatCompletion } from "@/api/chatStreamClient"
import { useAuth } from "@/context/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

const MAX_UI_MESSAGES = 20
const PLACEHOLDER = "问我球员、球队、比赛、排行或新闻"
const EMPTY_RESPONSE_FALLBACK = "我暂时没有整理出可展示的回答，请换一种问法再试。"

const EMPTY_HINTS = [
  "本赛季得分王是谁？",
  "湖人最近有什么比赛？",
  "今天的 MVP 是谁？",
]

function createMessageId() {
  return crypto.randomUUID()
}
//控制界面里最多显示20条消息
function clampMessages(messages) {
  return messages.slice(-MAX_UI_MESSAGES)
}

const ChatWidget = () => {
  const { user, loading } = useAuth()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState([])
  const [isStreaming, setIsStreaming] = useState(false)
  const scrollRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => {
    if (!open) {
      return
    }

    const viewport = scrollRef.current
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight//滚动条滚动到最底部
    }
  }, [messages, open])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  if (loading || !user) {
    return null
  }

  const stopStreaming = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsStreaming(false)
    setMessages((prev) => {
      if (!prev.length) {
        return prev
      }

      const next = [...prev]
      const last = next[next.length - 1]
      if (last.role === "assistant" && last.pending && !last.content) {
        next.pop()
      } else if (last.role === "assistant" && last.pending) {
        next[next.length - 1] = { ...last, pending: false }
      }
      return next
    })
  }

  const handleClose = () => {
    stopStreaming()
    setOpen(false)
  }

  const handleSubmit = async () => {
    const content = input.trim()
    if (!content || isStreaming) {
      return
    }

    const userMessage = {
      id: createMessageId(),
      role: "user",
      content,
    }
    const assistantMessageId = createMessageId()

    const requestMessages = [{ role: "user", content }]

    setOpen(true)
    setInput("")
    setIsStreaming(true)
    setMessages((prev) => clampMessages([
      ...prev,
      userMessage,
      {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        pending: true,
      },
    ]))

    const abortController = new AbortController()
    abortRef.current = abortController

    try {
      await streamChatCompletion(requestMessages, {
        signal: abortController.signal,
        onChunk: (chunk) => {
          // Stream chunks always append to the placeholder assistant message.
          setMessages((prev) => prev.map((message) => {
            if (message.id !== assistantMessageId) {
              return message
            }
            return {
              ...message,
              content: `${message.content}${chunk}`,
            }
          }))
        },
      })

      setMessages((prev) => prev.map((message) => {
        if (message.id !== assistantMessageId) {
          return message
        }
        return {
          ...message,
          content: message.content || EMPTY_RESPONSE_FALLBACK,
          pending: false,
        }
      }))
    } catch (error) {
      if (error?.name === "AbortError") {
        return
      }

      const message = error?.message || "AI 回复失败，请稍后再试。"
      setMessages((prev) => prev.map((item) => {
        if (item.id !== assistantMessageId) {
          return item
        }
        return {
          ...item,
          content: item.content || message,
          pending: false,
          error: true,
        }
      }))
    } finally {
      if (abortRef.current === abortController) {
        abortRef.current = null
      }
      setIsStreaming(false)
    }
  }

  const panelClassName = isMobile
    ? "fixed inset-4 z-[70] flex flex-col overflow-hidden rounded-3xl border bg-white/95 shadow-2xl backdrop-blur"
    : "fixed bottom-24 right-6 z-[70] flex h-[560px] w-[380px] flex-col overflow-hidden rounded-3xl border bg-white/95 shadow-2xl backdrop-blur"

  return (
    <>
      <Button
        type="button"
        size="icon-lg"
        className="fixed bottom-6 right-6 z-[70] rounded-full shadow-xl"
        onClick={() => {
          if (open) {
            handleClose()
            return
          }
          setOpen(true)
        }}
      >
        {isStreaming ? <Sparkles className="size-5 animate-pulse" /> : <MessageCircle className="size-5" />}
      </Button>

      {open ? (
        <div className={panelClassName}>
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <div className="text-sm font-semibold">AI 数据助手</div>
              <div className="text-xs text-muted-foreground">只回答 NBA 数据相关问题</div>
            </div>
            <Button type="button" variant="ghost" size="icon" onClick={handleClose}>
              <X className="size-4" />
            </Button>
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {!messages.length ? (
              <div className="space-y-3 rounded-2xl border border-dashed bg-muted/30 p-4 text-sm text-muted-foreground">
                <div className="font-medium text-foreground">可以这样问我</div>
                {EMPTY_HINTS.map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    className="block rounded-xl bg-white px-3 py-2 text-left text-sm text-foreground shadow-sm transition hover:bg-accent"
                    onClick={() => setInput(hint)}
                  >
                    {hint}
                  </button>
                ))}
              </div>
            ) : null}

            {messages.map((message) => (
              <div
                key={message.id}
                className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground",
                    message.error ? "border border-destructive/30 bg-destructive/10 text-destructive" : ""
                  )}
                >
                  {message.content ? (
                    message.content
                  ) : message.pending ? (
                    <div className="flex items-center gap-1.5 py-1">
                      <span className="size-2 animate-bounce rounded-full bg-muted-foreground/70" />
                      <span className="size-2 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:120ms]" />
                      <span className="size-2 animate-bounce rounded-full bg-muted-foreground/70 [animation-delay:240ms]" />
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t px-4 py-3">
            <div className="flex items-center gap-2">
              <Input
                value={input}
                placeholder={PLACEHOLDER}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault()
                    handleSubmit()
                  }
                }}
                disabled={isStreaming}
              />
              <Button type="button" size="icon" onClick={handleSubmit} disabled={!input.trim() || isStreaming}>
                <Send className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

export default ChatWidget
