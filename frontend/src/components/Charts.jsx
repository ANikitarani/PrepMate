import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { topicPerformance, weeklyProgress } from '../data/demoData.js'

const tooltipStyle = { border: '1px solid #e8eaf0', borderRadius: 12, boxShadow: '0 8px 24px rgba(26,34,59,.08)', fontSize: 11 }

export function ProgressChart({ type = 'line', height = 220, data, dataKey, valueLabel }) {
  const chartData = data || weeklyProgress
  const metric = dataKey || (type === 'bar' ? 'tasks' : 'hours')
  if (!chartData.length) return <div className="grid place-items-center rounded-xl bg-slate-50 text-xs text-slate-400" style={{ height }}>No activity recorded for this period.</div>
  if (type === 'bar') return <ResponsiveContainer width="100%" height={height}><BarChart data={chartData} barSize={18} margin={{ top: 8, right: 0, bottom: 0, left: -18 }}><CartesianGrid vertical={false} stroke="#eef0f5" strokeDasharray="3 3" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#98a0b2', fontSize: 10 }} dy={8} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#98a0b2', fontSize: 10 }} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => [valueLabel ? `${value} ${valueLabel}` : value, valueLabel || 'Value']} /><Bar dataKey={metric} name={valueLabel || metric} fill="#635bdb" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
  return <ResponsiveContainer width="100%" height={height}><ComposedChart data={chartData} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}><defs><linearGradient id="studyFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7068e8" stopOpacity={0.16} /><stop offset="100%" stopColor="#7068e8" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#eef0f5" strokeDasharray="3 3" /><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#98a0b2', fontSize: 10 }} dy={8} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#98a0b2', fontSize: 10 }} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} hrs`, 'Illustrative study time']} /><Line type="monotone" dataKey={metric} stroke="#635bdb" strokeWidth={2.5} dot={{ r: 3, fill: '#fff', stroke: '#635bdb', strokeWidth: 2 }} activeDot={{ r: 5 }} /><Bar dataKey={metric} fill="url(#studyFill)" /></ComposedChart></ResponsiveContainer>
}

export function TopicChart({ height = 220, data, metric = 'Confidence' }) {
  const chartData = data || topicPerformance
  if (!chartData.length) return <div className="grid place-items-center rounded-xl bg-slate-50 text-xs text-slate-400" style={{ height }}>Complete or add tasks to see topic data.</div>
  return <ResponsiveContainer width="100%" height={height}><BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 6 }} barSize={9}><CartesianGrid horizontal={false} stroke="#eef0f5" /><XAxis type="number" domain={[0, 100]} hide /><YAxis type="category" dataKey="topic" axisLine={false} tickLine={false} tick={{ fill: '#737d91', fontSize: 10 }} width={92} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}%`, metric]} /><Bar dataKey="score" radius={[0, 5, 5, 0]}>{chartData.map((entry, index) => <Cell key={entry.topic} fill={entry.focus ? '#f59e0b' : index % 2 ? '#a5b4fc' : '#635bdb'} />)}</Bar></BarChart></ResponsiveContainer>
}

export function TaskSplitChart({ data }) {
  const chartData = data || [{ name: 'Completed', value: 18, fill: '#635bdb' }, { name: 'In progress', value: 7, fill: '#a5b4fc' }, { name: 'To do', value: 9, fill: '#e8eaf2' }]
  const total = chartData.reduce((sum, item) => sum + item.value, 0)
  if (!total) return <div className="grid h-[150px] place-items-center text-xs text-slate-400">No tasks to chart.</div>
  return <div className="flex items-center gap-5"><div className="relative h-[150px] w-[150px] shrink-0"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="value" innerRadius={48} outerRadius={66} paddingAngle={3} stroke="none">{chartData.map((item) => <Cell key={item.name} fill={item.fill} />)}</Pie><Tooltip contentStyle={tooltipStyle} /></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 grid content-center text-center"><p className="text-xl font-bold text-slate-900">{total}</p><p className="text-[9px] text-slate-400">total tasks</p></div></div><div className="min-w-0 flex-1 space-y-3">{chartData.map((item) => <div className="flex items-center gap-2" key={item.name}><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: item.fill }} /><span className="truncate text-[11px] text-slate-500">{item.name}</span><span className="ml-auto text-xs font-semibold text-slate-700">{item.value}</span></div>)}</div></div>
}
