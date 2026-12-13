import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext.js'
import { useRouter } from '../context/RouterContext.js'
import { useToast } from '../context/ToastContext.js'
import { ApiError } from '../services/api.js'
import { validateRegisterForm, type FormErrors } from '../utils/validation.js'

export function RegisterPage() {
  const { register } = useAuth()
  const { navigate } = useRouter()
  const { showToast } = useToast()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<
    FormErrors<'name' | 'email' | 'password' | 'confirmPassword'>
  >({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setServerError('')

    const errors = validateRegisterForm({ name, email, password, confirmPassword })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      const user = await register(name.trim(), email.trim(), password)
      showToast(`Welcome to Encore, ${user.name}!`, 'success')
      navigate('/')
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to register account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#536b4c]">
          Join Encore
        </p>
        <h1 className="mt-2 font-serif text-3xl text-stone-900">Create your account.</h1>
        <p className="mt-1 text-sm text-stone-600">
          Book live events and manage your tickets in one place.
        </p>

        {serverError && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-900" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-stone-700">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3.5 py-2.5 text-sm focus:border-[#536b4c] focus:outline-none"
            />
            {fieldErrors.name && <p className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-stone-700">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3.5 py-2.5 text-sm focus:border-[#536b4c] focus:outline-none"
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-red-700">{fieldErrors.email}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-stone-700">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 chars with letter & number"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3.5 py-2.5 text-sm focus:border-[#536b4c] focus:outline-none"
            />
            {fieldErrors.password && <p className="mt-1 text-xs text-red-700">{fieldErrors.password}</p>}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-stone-700">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="mt-1 w-full rounded-lg border border-stone-300 bg-[#fafaf7] px-3.5 py-2.5 text-sm focus:border-[#536b4c] focus:outline-none"
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-lg bg-[#293128] py-3 text-sm font-semibold text-white transition hover:bg-[#536b4c] disabled:opacity-50"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-semibold text-[#536b4c] hover:underline"
          >
            Log in
          </button>
        </p>
      </div>
    </div>
  )
}
