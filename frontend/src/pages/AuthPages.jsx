import { useState } from 'react'
import { ArrowLeft, Eye, EyeOff, Sparkles } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

function AuthFrame({ title, description, children, footer }) {
  return <main className="min-h-screen bg-[#f5f6fa] px-4 py-8 sm:px-6"><div className="mx-auto max-w-md"><Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-700"><ArrowLeft size={16} /> Back home</Link><div className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-9"><Link to="/" className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-indigo-600 text-white"><Sparkles size={20} /></span><span className="font-bold text-slate-900">PrepMate <span className="text-indigo-600">AI</span></span></Link><h1 className="mt-8 text-2xl font-bold tracking-tight text-slate-900">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>{children}<div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">{footer}</div></div><p className="mt-5 text-center text-xs text-slate-400">Your personal AI placement preparation agent</p></div></main>
}

function FieldError({ children }) { return children ? <p className="mt-1 text-xs text-rose-600">{children}</p> : null }

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const submit = async (event) => {
    event.preventDefault(); setError(''); setErrors({})
    const next = {}
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
    if (!form.password) next.password = 'Enter your password.'
    if (Object.keys(next).length) { setErrors(next); return }
    setLoading(true)
    try { await login(form); navigate('/dashboard', { replace: true }) }
    catch (requestError) { setError(requestError.response?.data?.message || 'Unable to sign in. Please try again.') }
    finally { setLoading(false) }
  }
  return <AuthFrame title="Welcome back" description="Sign in to continue your placement preparation." footer={<>New to PrepMate? <Link className="font-semibold text-indigo-600 hover:text-indigo-700" to="/register">Create an account</Link></>}>
    <form onSubmit={submit} noValidate className="mt-7 space-y-5"><label className="block text-sm font-medium text-slate-700">Email address<input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100" /> <FieldError>{errors.email}</FieldError></label><label className="block text-sm font-medium text-slate-700">Password<span className="relative mt-2 block"><input type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="w-full rounded-xl border border-slate-200 px-4 py-3 pr-12 text-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-3 text-slate-400">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span><FieldError>{errors.password}</FieldError></label>{error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}<button disabled={loading} className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60">{loading ? 'Signing in...' : 'Login'}</button></form>
  </AuthFrame>
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const submit = async (event) => {
    event.preventDefault(); setError(''); setErrors({})
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Enter your full name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address.'
    if (form.password.length < 8) next.password = 'Password must be at least 8 characters.'
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.'
    if (Object.keys(next).length) { setErrors(next); return }
    setLoading(true)
    try { await register(form); setSuccess('Your account has been created successfully.'); window.setTimeout(() => navigate('/dashboard', { replace: true }), 700) }
    catch (requestError) { setError(requestError.response?.data?.message || 'Unable to create your account. Please try again.') }
    finally { setLoading(false) }
  }
  const inputClass = 'mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100'
  return <AuthFrame title="Create your account" description="Start building a preparation plan around your goals." footer={<>Already have an account? <Link className="font-semibold text-indigo-600 hover:text-indigo-700" to="/login">Login</Link></>}>
    <form onSubmit={submit} noValidate className="mt-7 space-y-4"><label className="block text-sm font-medium text-slate-700">Full name<input autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} /><FieldError>{errors.name}</FieldError></label><label className="block text-sm font-medium text-slate-700">Email address<input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={inputClass} /><FieldError>{errors.email}</FieldError></label><label className="block text-sm font-medium text-slate-700">Password<span className="relative mt-2 block"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className={`${inputClass} pr-12`} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-3 text-slate-400">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span><FieldError>{errors.password}</FieldError></label><label className="block text-sm font-medium text-slate-700">Confirm password<input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} className={inputClass} /><FieldError>{errors.confirmPassword}</FieldError></label>{error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}{success && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}<button disabled={loading} className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60">{loading ? 'Creating account...' : 'Get started'}</button></form>
  </AuthFrame>
}
