import { useEffect, useState, type FormEvent } from 'react'
import './App.css'

type EventItem = {
  id: string
  eventCode: string
  name: string
  venue: string
  category: string
  startsAt: string
  ticketPrice: number
  seatsAvailable: number
}

type AuthMode = 'login' | 'register' | null
type AuthResponse = { token: string; user: { email: string } }

const categories = ['All events', 'Concert', 'Conference', 'Sports', 'Theatre']

function App() {
  const [events, setEvents] = useState<EventItem[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All events')
  const [authMode, setAuthMode] = useState<AuthMode>(null)
  const [token, setToken] = useState(() => localStorage.getItem('ticket-token') ?? '')
  const [email, setEmail] = useState(() => localStorage.getItem('ticket-email') ?? '')
  const [tickets, setTickets] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const parameters = new URLSearchParams()
    if (search.trim()) parameters.set('name', search.trim())
    if (category !== 'All events') parameters.set('category', category)
    const path = parameters.size ? `/api/events/search?${parameters}` : '/api/events'

    setLoading(true)
    fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response))
        return response.json() as Promise<EventItem[]>
      })
      .then(setEvents)
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError') {
          setError(reason.message)
        }
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [search, category, refresh])

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    const mode = authMode ?? 'login'

    try {
      const response = await fetch(`/api/auth/${mode === 'register' ? 'register' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.get('email'),
          password: form.get('password'),
        }),
      })
      if (!response.ok) throw new Error(await readError(response))
      const result = (await response.json()) as AuthResponse
      localStorage.setItem('ticket-token', result.token)
      localStorage.setItem('ticket-email', result.user.email)
      setToken(result.token)
      setEmail(result.user.email)
      setAuthMode(null)
      setMessage(`Welcome, ${result.user.email}. You can now book tickets.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to sign in.')
    }
  }

  async function bookEvent(eventId: string) {
    if (!token) {
      setAuthMode('login')
      setMessage('Sign in or create an account to book tickets.')
      return
    }

    const count = tickets[eventId] ?? 1
    setError('')
    try {
      const response = await fetch(`/api/events/${eventId}/book`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tickets: count }),
      })
      if (!response.ok) throw new Error(await readError(response))
      const booking = (await response.json()) as { tickets: number; totalPrice: number }
      setMessage(`Booked ${booking.tickets} ticket${booking.tickets === 1 ? '' : 's'} for $${booking.totalPrice}.`)
      setRefresh((value) => value + 1)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to complete booking.')
    }
  }

  function signOut() {
    localStorage.removeItem('ticket-token')
    localStorage.removeItem('ticket-email')
    setToken('')
    setEmail('')
    setMessage('You have signed out.')
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Encore home">
          <span className="brand-mark">e</span>
          <span>encore<span className="brand-period">.</span></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-active" href="#events">Discover</a>
          <a href="#events">Events</a>
          <a href="#about">About</a>
        </nav>
        <div className="account-actions">
          {token ? (
            <>
              <span className="user-greeting">{email}</span>
              <button className="button button-outline" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <button className="text-button" onClick={() => setAuthMode('login')}>Log in</button>
              <button className="button button-dark" onClick={() => setAuthMode('register')}>Create account</button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> MAKE ROOM FOR THE MOMENT</p>
            <h1>Find your next<br /><span>unforgettable.</span></h1>
            <p className="hero-description">
              The best nights don’t happen by accident. Find the people, places, and live moments worth showing up for.
            </p>
            <a className="button button-dark hero-cta" href="#events">Explore events <span aria-hidden="true">↗</span></a>
          </div>
          <div className="hero-art" aria-label="Illustration of a live event" role="img">
            <div className="art-sun" />
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-ticket"><span>LIVE</span><strong>Make it<br />a night.</strong><i>✳</i></div>
            <span className="art-caption">GOOD THINGS HAPPEN<br />WHEN YOU SHOW UP.</span>
            <span className="art-star star-one">✳</span>
            <span className="art-star star-two">✳</span>
          </div>
          <div className="hero-index"><span>01</span><span className="index-rule" /><span>03</span></div>
        </section>

        <section className="events-section" id="events">
          <div className="section-heading">
            <div>
              <p className="eyebrow">YOUR NEXT STORY STARTS HERE</p>
              <h2>Find your kind of <span>night.</span></h2>
            </div>
            <p className="section-aside">Good plans, great people,<br />and a little bit of magic.</p>
          </div>

          <div className="event-controls">
            <label className="search-box">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search events"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                aria-label="Search events by name"
              />
            </label>
            <div className="category-list" aria-label="Filter by category">
              {categories.map((item) => (
                <button
                  className={`category-chip${category === item ? ' selected' : ''}`}
                  key={item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {message && <div className="notice" role="status">{message}<button onClick={() => setMessage('')} aria-label="Dismiss message">×</button></div>}
          {error && <div className="notice notice-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}

          {loading ? (
            <p className="empty-state">Finding your next great plan…</p>
          ) : events.length ? (
            <div className="event-grid">
              {events.map((event, index) => {
                const started = new Date(event.startsAt).getTime() <= Date.now()
                const soldOut = event.seatsAvailable === 0
                return (
                  <article className="event-card" key={event.id}>
                    <div className={`event-art event-art-${index % 3}`}>
                      <span className="event-category">{event.category}</span>
                      <span className="event-art-symbol" aria-hidden="true">{['✳', '◉', '✦'][index % 3]}</span>
                      <span className="event-date">{formatDate(event.startsAt)}</span>
                    </div>
                    <div className="event-details">
                      <p className="event-venue">{event.venue}</p>
                      <h3>{event.name}</h3>
                      <div className="event-meta">
                        <span>${event.ticketPrice} <small>/ ticket</small></span>
                        <span>{event.seatsAvailable} seats left</span>
                      </div>
                      <div className="booking-controls">
                        <label className="ticket-count">
                          <span className="sr-only">Tickets to book</span>
                          <input
                            type="number"
                            min="1"
                            max={event.seatsAvailable}
                            value={tickets[event.id] ?? 1}
                            onChange={(change) => setTickets({ ...tickets, [event.id]: Number(change.target.value) })}
                          />
                          <span>tickets</span>
                        </label>
                        <button
                          className="button button-dark book-button"
                          disabled={soldOut || started}
                          onClick={() => bookEvent(event.id)}
                        >
                          {soldOut ? 'Sold out' : started ? 'Event started' : 'Book now'}
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="empty-state">No upcoming events match your search. Try another category or search term.</p>
          )}
        </section>
      </main>

      <footer id="about">
        <a className="brand" href="/" aria-label="Encore home"><span className="brand-mark">e</span><span>encore<span className="brand-period">.</span></span></a>
        <p>Make memories. Leave the scrolling for later.</p>
        <span>© 2026 Encore</span>
      </footer>

      {authMode && (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setAuthMode(null)}>
          <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="modal-close" onClick={() => setAuthMode(null)} aria-label="Close dialog">×</button>
            <p className="eyebrow">YOUR NEXT NIGHT IS WAITING</p>
            <h2 id="auth-title">{authMode === 'register' ? 'Create your account.' : 'Welcome back.'}</h2>
            <form onSubmit={submitAuth}>
              <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
              <label>Password<input name="password" type="password" minLength={8} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} required /></label>
              <button className="button button-dark auth-submit" type="submit">{authMode === 'register' ? 'Create account' : 'Log in'}</button>
            </form>
            <p className="auth-switch">
              {authMode === 'register' ? 'Already have an account?' : 'New to encore?'}{' '}
              <button className="text-button" onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}>
                {authMode === 'register' ? 'Log in' : 'Create account'}
              </button>
            </p>
          </section>
        </div>
      )}
    </div>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(value))
}

async function readError(response: Response) {
  const result = (await response.json()) as { error?: string }
  return result.error ?? 'Something went wrong. Please try again.'
}

export default App
