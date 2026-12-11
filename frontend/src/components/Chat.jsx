import { Bot, Send, Sparkles, UserRound } from 'lucide-react'

export function ChatMessage({ message }) {
  const user = message.role === 'user'
  return <div className={`flex items-start gap-3 ${user ? 'flex-row-reverse' : ''}`}><span className={`grid size-8 shrink-0 place-items-center rounded-xl ${user ? 'bg-slate-200 text-slate-600' : 'bg-indigo-100 text-indigo-700'}`}>{user ? <UserRound size={15} /> : <Bot size={16} />}</span><div className={`max-w-[82%] rounded-2xl px-4 py-3 text-[13px] leading-6 ${user ? 'rounded-tr-md bg-indigo-600 text-white' : 'rounded-tl-md border border-slate-200/80 bg-white text-slate-600 shadow-sm'}`}><p>{message.text}</p>{message.demo && <p className={`mt-2 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-wider ${user ? 'text-indigo-200' : 'text-indigo-500'}`}><Sparkles size={10} /> PrepMate response</p>}</div></div>
}

export function ChatInput({ value, onChange, onSubmit, disabled }) {
  return <form onSubmit={onSubmit} className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-50"><textarea value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); onSubmit(event) } }} rows={1} placeholder="Ask about a topic or your study plan…" className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-3 py-2 text-xs leading-5 text-slate-700 outline-none placeholder:text-slate-400" /><button disabled={disabled || !value.trim()} aria-label="Send message" className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"><Send size={16} /></button></form>
}
