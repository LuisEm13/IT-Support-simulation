import React, { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
} from 'lucide-react'
import { db } from './cloud'

const screens = {
  login: ['Welcome back', 'Sign in to your LabDesk workspace.', 'Sign in'],
  signup: [
    'Create your account',
    'Save your lab progress and access it on any device.',
    'Create account',
  ],
  forgot: [
    'Reset your password',
    'Enter your email to receive a password reset link.',
    'Send reset link',
  ],
  reset: [
    'Choose a new password',
    'Use at least 8 characters for your new password.',
    'Update password',
  ],
}

function PasswordField({ title, name, current, disabled }) {
  const [visible, toggle] = useState(false)
  return (
    <div className="access-input">
      <LockKeyhole size={18} />
      <input
        id={'access-' + name}
        name={name}
        type={visible ? 'text' : 'password'}
        required
        minLength={current ? undefined : 8}
        disabled={disabled}
        placeholder={
          current
            ? 'Enter your password'
            : name === 'confirm'
              ? 'Repeat your password'
              : 'At least 8 characters'
        }
        autoComplete={current ? 'current-password' : 'new-password'}
      />
      <button
        aria-label={(visible ? 'Hide ' : 'Show ') + title.toLowerCase()}
        disabled={disabled}
        type="button"
        onClick={() => toggle(!visible)}
      >
        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </div>
  )
}

function authError(error) {
  if (error.status === 429) return 'Too many attempts. Please try again in a few minutes.'
  if (error.code === 'email_not_confirmed')
    return 'Confirm your email before signing in. Check your inbox for the link.'
  if (error.code === 'invalid_credentials') return 'Email or password is incorrect. Please try again.'
  if (error.code === 'same_password') return 'Choose a password different from your current one.'
  if (error.code === 'weak_password')
    return 'Choose a stronger password with a mix of letters, numbers and symbols.'
  if (error.code === 'user_already_exists') return 'Try signing in or resetting your password.'
  if (!error.status || error.status >= 500)
    return 'Unable to reach the sign-in service. Please try again.'
  return error.message
}

export function Login({ enterGuest, recovering, finishRecovery, signOut }) {
  const [mode, setMode] = useState(recovering ? 'reset' : 'login')
  const [email, setEmail] = useState('')
  const [issue, setIssue] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)
  const [title, description, action] = screens[mode]
  const login = mode === 'login',
    signup = mode === 'signup',
    forgot = mode === 'forgot'
  const passwordLabel = recovering ? 'New password' : 'Password'
  useEffect(() => {
    const previous = document.title
    document.title = action + ' · LabDesk'
    return () => {
      document.title = previous
    }
  }, [action])
  useEffect(() => {
    const params = new URLSearchParams(location.hash.slice(1))
    if (!recovering && params.has('error')) {
      setIssue('This email link is invalid or has expired. Request a new link or sign in.')
      history.replaceState(null, '', location.pathname)
    }
  }, [recovering])
  function switchTo(next) {
    setIssue('')
    setSuccess('')
    setMode(next)
  }
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    const password = fields.get('password')
    const address = email.trim()
    const redirectTo = location.origin + import.meta.env.BASE_URL
    setIssue('')
    if (signup && !fields.get('student').trim()) return setIssue('Enter your name to create an account.')
    if (recovering && password !== fields.get('confirm')) return setIssue('The passwords do not match.')
    setBusy(true)
    try {
      if (recovering) {
        const { error } = await db.auth.updateUser({ password })
        if (error) throw error
        setSuccess('Your password has been updated.')
      } else if (forgot) {
        const { error } = await db.auth.resetPasswordForEmail(address, { redirectTo })
        if (error) throw error
        setSuccess('If you have an account, a link to reset your password will arrive shortly.')
      } else {
        const credentials = { email: address, password }
        const { data, error } = signup
          ? await db.auth.signUp({
              ...credentials,
              options: {
                emailRedirectTo: redirectTo,
                data: { full_name: fields.get('student').trim() },
              },
            })
          : await db.auth.signInWithPassword(credentials)
        if (error) throw error
        if (signup && !data.session)
          setSuccess('Follow the link in your email to confirm your account, then sign in.')
      }
    } catch (error) {
      setIssue(authError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="access-page">
      <div className="access-visual">
        <div className="access-brand">
          <img src={import.meta.env.BASE_URL + 'logo.svg'} alt="" width="39" height="39" />
          LabDesk
        </div>
        <img className="access-art" src={import.meta.env.BASE_URL + 'lab-station.svg'} alt="" />
        <div className="access-caption">
          <h2>Your virtual IT lab</h2>
          <p>Build a PC, configure networks, and resolve support tickets in a simulated office.</p>
        </div>
      </div>
      <section className="access-panel" aria-labelledby="access-title">
        <div className="access-content">
          {success ? (
            <div role="status" className="access-result">
              <CheckCircle2 size={38} />
              <h1 id="access-title">{recovering ? 'Password updated' : 'Check your inbox'}</h1>
              <p>{success}</p>
              <button
                className="access-action"
                onClick={recovering ? finishRecovery : () => switchTo('login')}
              >
                {recovering ? 'Open workspace' : 'Back to sign in'} <ArrowRight size={19} />
              </button>
            </div>
          ) : (
            <>
              <h1 id="access-title">{title}</h1>
              <p>{description}</p>
              <form key={mode} onSubmit={submit} aria-busy={busy}>
                {signup && (
                  <div>
                    <label htmlFor="access-student">Student name</label>
                    <div className="access-input">
                      <UserRound size={18} />
                      <input
                        id="access-student"
                        name="student"
                        placeholder="Your full name"
                        autoComplete="name"
                        maxLength={55}
                        required
                        disabled={busy}
                      />
                    </div>
                  </div>
                )}
                {!recovering && (
                  <div>
                    <label htmlFor="access-email">Email address</label>
                    <div className="access-input">
                      <Mail size={18} />
                      <input
                        id="access-email"
                        name="email"
                        type="email"
                        value={email}
                        autoComplete="email"
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                        disabled={busy}
                      />
                    </div>
                  </div>
                )}
                {!forgot && (
                  <div>
                    <div className="access-row">
                      <label htmlFor="access-password">{passwordLabel}</label>
                      {login && (
                        <button type="button" disabled={busy} onClick={() => switchTo('forgot')}>
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <PasswordField
                      name="password"
                      title={passwordLabel}
                      current={login}
                      disabled={busy}
                    />
                  </div>
                )}
                {recovering && (
                  <div>
                    <label htmlFor="access-confirm">Confirm new password</label>
                    <PasswordField name="confirm" title="password confirmation" disabled={busy} />
                  </div>
                )}
                {issue && (
                  <p className="access-error" role="alert">
                    <CircleAlert size={17} />
                    {issue}
                  </p>
                )}
                <button className="access-action" type="submit" disabled={busy}>
                  {busy ? (
                    <>
                      <LoaderCircle className="animate-spin" size={18} /> Please wait…
                    </>
                  ) : (
                    <>
                      {action}
                      <ArrowRight size={18} />
                    </>
                  )}
                </button>
              </form>
              {forgot || recovering ? (
                <button
                  className="access-back"
                  onClick={recovering ? signOut : () => switchTo('login')}
                  disabled={busy}
                >
                  <ArrowLeft size={16} /> Back to sign in
                </button>
              ) : (
                <div className="access-switch">
                  {signup ? 'Already have an account?' : 'Don’t have an account?'}{' '}
                  <button disabled={busy} onClick={() => switchTo(signup ? 'login' : 'signup')}>
                    {signup ? 'Sign in' : 'Create account'}
                  </button>
                </div>
              )}
              {login && (
                <>
                  <div className="access-divider">or</div>
                  <button className="access-guest" type="button" onClick={enterGuest} disabled={busy}>
                    <UserRound size={18} />
                    Continue as guest
                  </button>
                  <small>Guest progress stays in this browser.</small>
                </>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  )
}
