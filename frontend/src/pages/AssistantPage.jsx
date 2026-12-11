import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bot, Clock3, PanelLeftClose, Plus, Sparkles } from 'lucide-react'
import { ChatInput, ChatMessage } from '../components/Chat.jsx'
import { EmptyState, LoadingState, PageHeader } from '../components/ui.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { agentApi } from '../services/api.js'

const prompts = ['I want to prepare for placements.', 'What should I study next?', 'Show my learning progress.']
const toMessages = (items = []) => items.map((item) => ({ role: item.role, text: item.content, createdAt: item.createdAt }))

export default function AssistantPage() {
  const location = useLocation()
  const { user, source, notify, refreshWorkspaceData } = useWorkspace()
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState('')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [historyOpen, setHistoryOpen] = useState(true)
  const [runtime, setRuntime] = useState(null)
  const [pageError, setPageError] = useState('')
  const [latestStatuses, setLatestStatuses] = useState([])

  const loadConversation = useCallback(async (conversation) => {
    const detail = await agentApi.getConversation(conversation._id)
    setActiveId(String(detail._id))
    setMessages(toMessages(detail.messages))
    setLatestStatuses([])
  }, [])

  const initialize = useCallback(async () => {
    if (!user?._id || source !== 'backend') { setLoading(false); return }
    setLoading(true)
    setPageError('')
    try {
      const [status, list] = await Promise.all([agentApi.status(), agentApi.conversations(user._id)])
      setRuntime(status)
      setConversations(list)
      if (location.state?.startNew || !list.length) {
        const created = await agentApi.createConversation(user._id)
        setConversations((items) => [created, ...items])
        await loadConversation(created)
      } else await loadConversation(list[0])
    } catch (error) {
      setPageError(error.response?.data?.message || 'Could not connect to the agent API.')
    } finally { setLoading(false) }
  }, [loadConversation, location.state?.startNew, source, user?._id])

  useEffect(() => { void initialize() }, [initialize])
  useEffect(() => { if (location.state?.prompt) setInput(location.state.prompt) }, [location.state?.prompt])

  const startConversation = async () => {
    if (!user?._id || source !== 'backend' || busy) return
    try {
      const created = await agentApi.createConversation(user._id)
      setConversations((items) => [created, ...items])
      setActiveId(String(created._id))
      setMessages([])
      setLatestStatuses([])
      setPageError('')
    } catch (error) { notify(error.response?.data?.message || 'Could not start a conversation.', 'error') }
  }

  const selectConversation = async (conversation) => {
    try { await loadConversation(conversation); setPageError('') }
    catch (error) { setPageError(error.response?.data?.message || 'Could not load this conversation.') }
  }

  const submit = async (event) => {
    event.preventDefault()
    const content = input.trim()
    if (!content || busy || !activeId) return
    setInput('')
    setBusy(true)
    setPageError('')
    setMessages((items) => [...items, { role: 'user', text: content }])
    try {
      const result = await agentApi.sendMessage(activeId, content)
      const updated = result.conversation
      const savedMessages = toMessages(updated.messages).map((message, index, all) => index === all.length - 1 && message.role === 'assistant' ? { ...message, mode: result.mode, clarification: result.clarification, outcomes: result.outcomes } : message)
      setMessages(savedMessages)
      setLatestStatuses(result.statuses || [])
      setRuntime((current) => ({ ...current, provider: result.mode === 'ollama' ? 'ollama' : 'deterministic-fallback', ollama: result.ollama }))
      setConversations((items) => [updated, ...items.filter((item) => String(item._id) !== String(updated._id))])
      if (result.outcomes?.some((outcome) => outcome.success && ['createLearningPlan', 'addStudyTask', 'updateTaskStatus', 'saveUserMemory', 'recordFeedback'].includes(outcome.tool))) await refreshWorkspaceData()
    } catch (error) {
      setMessages((items) => [...items, { role: 'assistant', text: error.response?.data?.message || 'The agent request failed. Your message may not have been saved; try again after checking the connection.', error: true }])
    } finally { setBusy(false) }
  }

  const runtimeLabel = useMemo(() => {
    if (source !== 'backend') return 'Backend required'
    if (!runtime) return 'Checking Ollama'
    return runtime.ollama?.available ? `Ollama · ${runtime.ollama.model}` : 'Deterministic fallback · Ollama unavailable'
  }, [runtime, source])

  return <>
    <PageHeader eyebrow="Think it through together" title="AI study assistant" description="The agent can clarify a goal, use approved study tools, and keep this conversation in your session history." action={<span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold ${runtime?.ollama?.available ? 'border-emerald-100 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><span className={`size-1.5 rounded-full ${runtime?.ollama?.available ? 'bg-emerald-500' : 'bg-amber-500'}`} />{runtimeLabel}</span>} />
    {loading ? <LoadingState label="Loading saved agent conversations…" /> : source !== 'backend' ? <EmptyState title="Connect the backend to use the agent" description="The assistant does not generate sample AI replies. Connect the API and MongoDB to start a persistent conversation." /> : pageError && !activeId ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{pageError}<button onClick={() => void initialize()} className="ml-3 font-semibold underline">Retry</button></div> : <section className="flex h-[min(740px,calc(100vh-245px))] min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_4px_24px_rgba(28,39,73,.05)]">
      {historyOpen && <aside className="hidden w-[245px] shrink-0 flex-col border-r border-slate-100 bg-slate-50/70 p-3 sm:flex"><button onClick={() => void startConversation()} className="flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-xs font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"><Plus size={14} /> New conversation</button><div className="mb-2 mt-6 flex items-center justify-between px-2"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-400">Saved conversations</p><Clock3 size={12} className="text-slate-400" /></div><div className="space-y-1 overflow-y-auto">{conversations.map((chat) => <button key={chat._id} onClick={() => void selectConversation(chat)} className={`w-full truncate rounded-lg px-3 py-2.5 text-left text-[11px] transition ${activeId === String(chat._id) ? 'bg-indigo-100/80 font-semibold text-indigo-800' : 'text-slate-500 hover:bg-white hover:text-slate-800'}`}><span className="mr-2 inline-block size-1.5 rounded-full bg-indigo-400" />{chat.title || `Session ${chat.sessionNumber}`}</button>)}</div><div className="mt-auto rounded-xl border border-slate-200 bg-white p-3"><p className="text-[10px] font-bold text-slate-700">{runtimeLabel}</p><p className="mt-1 text-[9px] leading-4 text-slate-500">Ollama model availability is checked by the backend. Fallback actions use explicit rules and are labelled in responses.</p></div></aside>}
      <div className="flex min-w-0 flex-1 flex-col"><div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4 sm:px-5"><div className="flex items-center gap-2.5"><button onClick={() => setHistoryOpen((value) => !value)} className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 sm:block" aria-label={historyOpen ? 'Hide history' : 'Show history'}><PanelLeftClose size={16} className={!historyOpen ? 'rotate-180' : ''} /></button><span className="grid size-8 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><Bot size={17} /></span><div><p className="text-xs font-semibold text-slate-800">PrepMate Sidekick</p><p className="text-[9px] text-slate-400">Persistent agent conversation</p></div></div><button onClick={() => void startConversation()} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50 sm:hidden"><Plus size={13} /> New</button></div>
        <div className="flex-1 space-y-5 overflow-y-auto bg-[#fbfbfd] px-4 py-5 sm:px-7 sm:py-7">{messages.length === 0 ? <div className="grid h-full place-items-center text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-100 text-indigo-600"><Sparkles size={21} /></span><h2 className="mt-4 text-sm font-bold text-slate-800">What are you preparing for?</h2><p className="mt-1 text-xs text-slate-400">The agent will ask for details it needs before planning.</p></div></div> : messages.map((message, index) => <div key={`${activeId}-${index}`}><ChatMessage message={message} />{message.mode && <p className="ml-11 mt-1 text-[9px] font-medium text-slate-400">{message.mode === 'ollama' ? `Ollama response${runtime?.ollama?.model ? ` · ${runtime.ollama.model}` : ''}` : 'Deterministic fallback · not an LLM response'}</p>}{message.outcomes?.length > 0 && <ul className="ml-11 mt-2 space-y-1 text-[10px] text-slate-500">{message.outcomes.map((outcome, outcomeIndex) => <li key={`${outcome.tool}-${outcomeIndex}`} className={outcome.success ? 'text-emerald-700' : 'text-rose-700'}>{outcome.success ? '✓' : '×'} {outcome.tool}: {outcome.summary}</li>)}</ul>}</div>)}{busy && <div className="ml-11 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-[10px] text-indigo-700" role="status"><span className="font-semibold">AI is thinking…</span><span className="ml-2 text-indigo-500">Approved tools will run when selected.</span></div>}{pageError && <p role="alert" className="ml-11 text-xs text-rose-600">{pageError}</p>}{latestStatuses.length > 0 && <details className="ml-11 rounded-xl border border-slate-200 bg-white p-3"><summary className="cursor-pointer text-[10px] font-semibold text-slate-600">Backend execution stages and tool state</summary><ol className="mt-2 space-y-1">{latestStatuses.map((event, index) => <li key={`${event.state}-${index}`} className="flex gap-2 text-[9px] text-slate-500"><span className="w-36 shrink-0 font-medium text-slate-700">{event.state}</span><span>{event.detail}</span></li>)}</ol></details>}</div>
        <div className="shrink-0 border-t border-slate-100 bg-white p-3 sm:px-5 sm:py-4"><div className="mb-3 flex gap-2 overflow-x-auto pb-1">{prompts.map((prompt) => <button key={prompt} onClick={() => setInput(prompt)} className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-[9px] font-medium text-slate-500 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700">{prompt}</button>)}</div><ChatInput value={input} onChange={setInput} onSubmit={submit} disabled={busy || !activeId} /><p className="mt-2 text-center text-[9px] text-slate-400">Messages are saved in MongoDB. Ollama is used only when the configured model is available.</p></div>
      </div>
    </section>}
  </>
}
