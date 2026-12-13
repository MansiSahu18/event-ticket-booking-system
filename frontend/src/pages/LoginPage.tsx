import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext.js'
import { useRouter } from '../context/RouterContext.js'
import { useToast } from '../context/ToastContext.js'
import { ApiError } from '../services/api.js'
import { validateLoginForm, type FormErrors } from '../utils/validation.js'

export function LoginPage() {
  const { login } = useAuth()
  const { navigate } = useRouter()
  const { showToast } = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FormErrors<'email' | 'password'>>({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setServerError('')

    const errors = validateLoginForm({ email, password })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const user = await login(email.trim(), password)
      showToast(`Signed in as ${user.name}.`, 'success')
      navigate(user.role === 'ADMIN' ? '/admin' : '/')
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#536b4c]">
          Welcome Back
        </p>
        <h1 className="mt-2 font-serif text-3xl text-stone-900">Sign in to Encore.</h1>
        <p className="mt-1 text-sm text-stone-600">
          Access your bookings or reserve seats for upcoming events.
        </p>

        {serverError && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-stone-700">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3.5 py-2.5 text-sm focus:border-[#536b4c] focus:outline-none"
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-semibold text-stone-700">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3.5 py-2.5 text-sm focus:border-[#536b4c] focus:outline-none"
            />
            {fieldErrors.password && <p className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-lg bg-[#293128] py-3 text-sm font-semibold text-white transition hover:bg-[#536b4c] disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          New to Encore?{' '}
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-semibold text-[#536b4c] hover:underline"
          >
            Create an account
          </button>
        </p>
      </div>
    </div>
  )
}
