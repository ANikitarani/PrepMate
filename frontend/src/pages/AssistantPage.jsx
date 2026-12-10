import { useRef, useState } from 'react'
import { Bot, CircleHelp, Clock3, MessageSquarePlus, MoreHorizontal, PanelLeftClose, Plus, Sparkles, Trash2 } from 'lucide-react'
import { ChatInput, ChatMessage } from '../components/Chat.jsx'
import { ConfirmationDialog, PageHeader } from '../components/ui.jsx'

const sampleChats = [
  { id: 1, title: 'Two-pointer technique', messages: [{ role: 'assistant', text: 'Hi Anika! What would you like to work on today? I can help you organize a concept, plan a practice session, or reflect on your progress.', demo: true }, { role: 'user', text: 'Can you help me understand when to use two pointers?' }, { role: 'assistant', text: 'A helpful starting point is to look for a sorted sequence or a pair of values. One pointer can move from each end, or two can move at different speeds. Try asking: can moving one pointer eliminate a set of possibilities?', demo: true }] },
  { id: 2, title: 'Behavioral interview prep', messages: [{ role: 'assistant', text: 'Let’s prepare a story using Situation, Task, Action, and Result. Which project would you like to use as your example?', demo: true }] },
  { id: 3, title: 'Study plan for this week', messages: [{ role: 'assistant', text: 'A balanced demo plan could pair one technical practice block with a shorter reflection session each day. Adjust the pace to fit your schedule.', demo: true }] },
]
const prompts = ['Explain a concept simply', 'Help me plan a 30-minute study session', 'Give me an interview practice prompt']

export default function AssistantPage() {
  const [activeId, setActiveId] = useState(1)
  const [messages, setMessages] = useState(sampleChats[0].messages)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(true)
  const timer = useRef(null)
  const chooseChat = (chat) => { setActiveId(chat.id); setMessages(chat.messages); setTyping(false) }
  const submit = (event) => {
    event.preventDefault()
    const text = input.trim()
    if (!text || typing) return
    setMessages((current) => [...current, { role: 'user', text }])
    setInput('')
    setTyping(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setMessages((current) => [...current, { role: 'assistant', text: 'This workspace is in demo mode. Your message stayed in this browser session; no AI request was sent. A real study assistant will be connected in a later module.', demo: true }])
      setTyping(false)
    }, 650)
  }
  const clear = () => { window.clearTimeout(timer.current); setTyping(false); setMessages([]); setConfirmClear(false) }
  const newChat = () => { setActiveId(null); setMessages([{ role: 'assistant', text: 'New demo conversation. Try a suggested prompt below. No AI service is connected yet.', demo: true }]) }
  return <>
    <PageHeader eyebrow="Think it through together" title="AI study assistant" description="A focused space for questions, reflection, and learning practice." action={<span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-500" />Demo mode</span>} />
    <section className="flex h-[min(700px,calc(100vh-245px))] min-h-[500px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_24px_rgba(28,39,73,.05)]">
      {historyOpen && <aside className="hidden w-[230px] shrink-0 flex-col border-r border-slate-100 bg-slate-50/70 p-3 sm:flex"><button onClick={newChat} className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"><Plus size={14} /> New conversation</button><div className="mb-2 mt-6 flex items-center justify-between px-2"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">Recent demo chats</p><Clock3 size={12} className="text-slate-400" /></div><div className="space-y-1">{sampleChats.map((chat) => <button key={chat.id} onClick={() => chooseChat(chat)} className={`w-full truncate rounded-lg px-3 py-2.5 text-left text-[11px] transition ${activeId === chat.id ? 'bg-indigo-100/80 font-semibold text-indigo-800' : 'text-slate-500 hover:bg-white hover:text-slate-800'}`}><span className="mr-2 inline-block size-1.5 rounded-full bg-indigo-400" />{chat.title}</button>)}</div><div className="mt-auto rounded-xl border border-amber-100 bg-amber-50/70 p-3"><p className="text-[10px] font-bold text-amber-800">Sample conversations</p><p className="mt-1 text-[9px] leading-4 text-amber-700">These are illustrative examples, not saved AI chat history.</p></div></aside>}
      <div className="flex min-w-0 flex-1 flex-col"><div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4 sm:px-5"><div className="flex items-center gap-2.5"><button onClick={() => setHistoryOpen((value) => !value)} className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 sm:block" aria-label={historyOpen ? 'Hide history' : 'Show history'}><PanelLeftClose size={16} className={!historyOpen ? 'rotate-180' : ''} /></button><span className="grid size-8 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><Bot size={17} /></span><div><p className="text-xs font-semibold text-slate-800">PrepMate Sidekick</p><p className="flex items-center gap-1 text-[9px] text-slate-400"><span className="size-1.5 rounded-full bg-emerald-500" />Demo assistant · no AI connected</p></div></div><div className="flex items-center gap-1"><button onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={13} /><span className="hidden sm:inline">Clear conversation</span></button><button aria-label="More options" className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"><MoreHorizontal size={17} /></button></div></div>
        <div className="flex-1 space-y-5 overflow-y-auto bg-[#fbfbfd] px-4 py-5 sm:px-7 sm:py-7">{messages.length === 0 ? <div className="grid h-full place-items-center text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-100 text-indigo-600"><MessageSquarePlus size={21} /></span><h2 className="mt-4 text-sm font-bold text-slate-800">Conversation cleared</h2><p className="mt-1 text-xs text-slate-400">Start a new demo conversation below.</p></div></div> : messages.map((message, index) => <ChatMessage key={`${index}-${message.role}`} message={message} />)}{typing && <div className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><Bot size={16} /></span><div className="flex gap-1 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3"><i className="size-1.5 animate-bounce rounded-full bg-indigo-400" /><i className="size-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:120ms]" /><i className="size-1.5 animate-bounce rounded-full bg-indigo-400 [animation-delay:240ms]" /></div></div>}</div>
        <div className="shrink-0 border-t border-slate-100 bg-white p-3 sm:px-5 sm:py-4"><div className="mb-3 flex gap-2 overflow-x-auto pb-1">{prompts.map((prompt) => <button key={prompt} onClick={() => setInput(prompt)} className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-[9px] font-medium text-slate-500 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700">{prompt}</button>)}</div><ChatInput value={input} onChange={setInput} onSubmit={submit} disabled={typing} /><p className="mt-2 flex items-center justify-center gap-1 text-[9px] text-slate-400"><Sparkles size={10} /> Demo UI only · Messages are not sent to an AI or saved</p></div>
      </div>
    </section>
    <ConfirmationDialog open={confirmClear} title="Clear this conversation?" description="The messages will be cleared from this browser view. Sample conversation history remains available in the demo list." confirmLabel="Clear messages" destructive onCancel={() => setConfirmClear(false)} onConfirm={clear} />
  </>
}
