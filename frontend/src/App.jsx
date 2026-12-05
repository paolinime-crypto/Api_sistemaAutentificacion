import { useEffect, useId, useState } from 'react'
import { apiRequest } from './lib/api.js'
import './App.css'

const currentYear = new Date().getFullYear()

function Field({ label, ...props }) {
  const id = useId()

  return (
    <label className="field" htmlFor={id}>
      <span>{label}</span>
      <input id={id} {...props} />
    </label>
  )
}

function App() {
  const resetToken = new URLSearchParams(window.location.search).get('token')
  const initialToken = resetToken ? null : 'cookie-session'
  const [screen, setScreen] = useState(resetToken ? 'reset' : 'login')
  const [token, setToken] = useState(initialToken)
  const [user, setUser] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(Boolean(initialToken))
  const [feedback, setFeedback] = useState(null)
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [registerForm, setRegisterForm] = useState({
    name: '',
    email: '',
    password: '',
  })
  const [verifyEmail, setVerifyEmail] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [forgotEmail, setForgotEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [profileForm, setProfileForm] = useState({ name: '', email: '' })
  const [avatarUrl, setAvatarUrl] = useState('')
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  })

  useEffect(() => {
    if (!token) return undefined

    let active = true
    apiRequest('/users/profile', { token })
      .then(({ user: profile }) => {
        if (!active) return
        setUser(profile)
        setProfileForm({ name: profile.name, email: profile.email })
        setAvatarUrl(profile.avatarUrl || '')
      })
      .catch((error) => {
        if (!active) return
        setToken(null)
        setUser(null)
        if (
          error.message === 'Token no proporcionado' ||
          error.message === 'Sesión inválida o cerrada'
        ) {
          setLoadingProfile(false)
          return
        }
        setFeedback({
          type: 'error',
          text: `Tu sesión ya no está disponible. ${error.message}`,
        })
      })
      .finally(() => {
        if (active) setLoadingProfile(false)
      })

    return () => {
      active = false
    }
  }, [token])

  const runAction = async (action, onSuccess) => {
    setBusy(true)
    setFeedback(null)

    try {
      const result = await action()
      onSuccess?.(result)
      if (result?.message) {
        setFeedback({ type: 'success', text: result.message })
      }
    } catch (error) {
      if (error.message === 'Verifica tu correo electrónico antes de iniciar sesión') {
        setVerifyEmail(loginForm.email.trim())
        setVerificationCode('')
        setScreen('verify')
        setFeedback({
          type: 'error',
          text: 'Verifica tu correo para acceder. Puedes reenviar el código desde aquí.',
        })
      } else {
        setFeedback({
          type: 'error',
          text:
            error.message === 'Credenciales incorrectas'
              ? 'Correo o contraseña incorrectos. Si olvidaste tu contraseña, solicita un enlace de recuperación.'
              : error.message,
        })
      }
    } finally {
      setBusy(false)
    }
  }

  const clearSession = () => {
    setToken(null)
    setUser(null)
  }

  const showScreen = (nextScreen) => {
    setFeedback(null)
    setScreen(nextScreen)
  }

  const handleLogin = (event) => {
    event.preventDefault()
    runAction(
      async () => {
        const result = await apiRequest('/auth/login', {
          method: 'POST',
          body: loginForm,
        })
        setToken('cookie-session')
        setUser(result.user)
        setProfileForm({ name: result.user.name, email: result.user.email })
        setAvatarUrl(result.user.avatarUrl || '')
        setScreen('profile')
        return result
      },
    )
  }

  const handleRegister = (event) => {
    event.preventDefault()
    runAction(
      () =>
        apiRequest('/auth/register', {
          method: 'POST',
          body: registerForm,
        }),
      () => {
        setVerifyEmail(registerForm.email.trim())
        setVerificationCode('')
        setScreen('verify')
      },
    )
  }

  const handleVerify = (event) => {
    event.preventDefault()
    runAction(
      () =>
        apiRequest('/auth/verify-email', {
          method: 'POST',
          body: { email: verifyEmail, code: verificationCode },
        }),
      () => {
        setLoginForm((current) => ({ ...current, email: verifyEmail }))
        setScreen('login')
      },
    )
  }

  const handleResendVerification = () => {
    runAction(() =>
      apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: { email: verifyEmail },
      }),
    )
  }

  const handleForgotPassword = (event) => {
    event.preventDefault()
    runAction(() =>
      apiRequest('/password/forgot-password', {
        method: 'POST',
        body: { email: forgotEmail },
      }),
    )
  }

  const handleResetPassword = (event) => {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Las contraseñas no coinciden.' })
      return
    }

    runAction(
      () =>
        apiRequest('/password/reset-password', {
          method: 'POST',
          body: { token: resetToken, newPassword },
        }),
      (result) => {
        setNewPassword('')
        setConfirmPassword('')
        clearSession()
        window.history.replaceState({}, '', window.location.pathname)
        if (!result.isEmailVerified) {
          setVerifyEmail(result.email)
          setVerificationCode('')
          setScreen('verify')
        } else {
          setScreen('login')
        }
      },
    )
  }

  const handleProfileUpdate = (event) => {
    event.preventDefault()
    runAction(
      () =>
        apiRequest('/users/profile', {
          method: 'PATCH',
          token,
          body: profileForm,
        }),
      (result) => {
        setUser(result.user)
        setProfileForm({
          name: result.user.name,
          email: result.user.email,
        })
        setAvatarUrl(result.user.avatarUrl || '')
        if (!result.user.isEmailVerified) {
          setVerifyEmail(result.user.email)
          clearSession()
          setScreen('verify')
        }
      },
    )
  }

  const handleAvatarUpdate = (event) => {
    event.preventDefault()
    runAction(
      () =>
        apiRequest('/users/avatar', {
          method: 'PATCH',
          token,
          body: { avatarUrl: avatarUrl.trim() || null },
        }),
      (result) =>
        setUser((current) => ({ ...current, avatarUrl: result.avatarUrl || '' })),
    )
  }

  const handlePasswordChange = (event) => {
    event.preventDefault()
    runAction(
      () =>
        apiRequest('/users/password', {
          method: 'PATCH',
          token,
          body: passwordForm,
        }),
      () => setPasswordForm({ currentPassword: '', newPassword: '' }),
    )
  }

  const handleLogout = () => {
    runAction(
      () => apiRequest('/auth/logout', { method: 'POST', token }),
      () => {
        clearSession()
        setScreen('login')
      },
    )
  }

  const handleLogoutAll = () => {
    runAction(
      () => apiRequest('/auth/logout-all', { method: 'POST', token }),
      () => {
        clearSession()
        setScreen('login')
      },
    )
  }

  return (
    <main className="page-shell">
      <header className="site-header">
        <a
          className="brand"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            showScreen(token ? 'profile' : 'login')
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          <span>Sistema Seguro</span>
        </a>
        <span className="header-note">Autenticación protegida</span>
      </header>

      <section className={`auth-card ${token && user ? 'profile-card' : ''}`}>
        {loadingProfile && !user ? (
          <div className="loading-state" role="status">
            Cargando tu perfil…
          </div>
        ) : token && user ? (
          <>
            <div className="profile-heading">
              <div className="avatar" aria-hidden="true">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" />
                ) : (
                  <span>{user.name?.charAt(0)?.toUpperCase() || 'U'}</span>
                )}
              </div>
              <div>
                <p className="eyebrow">Tu cuenta</p>
                <h1>Hola, {user.name}</h1>
                <p className="muted">{user.email}</p>
              </div>
            </div>

            <div className="profile-grid">
              <form className="form-panel" onSubmit={handleProfileUpdate}>
                <h2>Datos personales</h2>
                <Field
                  label="Nombre completo"
                  name="name"
                  autoComplete="name"
                  minLength={3}
                  maxLength={100}
                  required
                  value={profileForm.name}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                />
                <Field
                  label="Correo electrónico"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={profileForm.email}
                  onChange={(event) =>
                    setProfileForm((current) => ({
                      ...current,
                      email: event.target.value,
                    }))
                  }
                />
                <button className="button button-primary" disabled={busy}>
                  Guardar cambios
                </button>
              </form>

              <form className="form-panel" onSubmit={handleAvatarUpdate}>
                <h2>Fotografía de perfil</h2>
                <Field
                  label="URL de la imagen"
                  name="avatarUrl"
                  type="url"
                  placeholder="https://ejemplo.com/foto.jpg"
                  value={avatarUrl}
                  onChange={(event) => setAvatarUrl(event.target.value)}
                />
                <p className="field-hint">
                  Deja el campo vacío para quitar tu fotografía.
                </p>
                <button className="button button-secondary" disabled={busy}>
                  Actualizar fotografía
                </button>
              </form>

              <form className="form-panel" onSubmit={handlePasswordChange}>
                <h2>Cambiar contraseña</h2>
                <Field
                  label="Contraseña actual"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      currentPassword: event.target.value,
                    }))
                  }
                />
                <Field
                  label="Nueva contraseña"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={passwordForm.newPassword}
                  onChange={(event) =>
                    setPasswordForm((current) => ({
                      ...current,
                      newPassword: event.target.value,
                    }))
                  }
                />
                <button className="button button-secondary" disabled={busy}>
                  Cambiar contraseña
                </button>
              </form>
            </div>

            <div className="session-actions">
              <button
                className="button button-quiet"
                type="button"
                disabled={busy}
                onClick={handleLogout}
              >
                Cerrar esta sesión
              </button>
              <button
                className="button button-danger"
                type="button"
                disabled={busy}
                onClick={handleLogoutAll}
              >
                Cerrar todas las sesiones
              </button>
            </div>
          </>
        ) : screen === 'register' ? (
          <div className="auth-content">
            <p className="eyebrow">Crear cuenta</p>
            <h1>Empieza de forma segura</h1>
            <p className="muted">Te enviaremos un código para verificar tu correo.</p>
            <form className="form-stack" onSubmit={handleRegister}>
              <Field
                label="Nombre completo"
                name="name"
                autoComplete="name"
                minLength={3}
                maxLength={100}
                required
                value={registerForm.name}
                onChange={(event) =>
                  setRegisterForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
              <Field
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={registerForm.email}
                onChange={(event) =>
                  setRegisterForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
              />
              <Field
                label="Contraseña"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={registerForm.password}
                onChange={(event) =>
                  setRegisterForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
              />
              <button className="button button-primary" disabled={busy}>
                {busy ? 'Creando cuenta…' : 'Crear cuenta'}
              </button>
            </form>
            <p className="switch-copy">
              ¿Ya tienes cuenta?{' '}
              <button className="text-button" onClick={() => showScreen('login')}>
                Inicia sesión
              </button>
            </p>
          </div>
        ) : screen === 'verify' ? (
          <div className="auth-content">
            <p className="eyebrow">Verificación de correo</p>
            <h1>Confirma tu dirección</h1>
            <p className="muted">
              Ingresa el código de seis dígitos enviado a tu correo.
            </p>
            <form className="form-stack" onSubmit={handleVerify}>
              <Field
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={verifyEmail}
                onChange={(event) => setVerifyEmail(event.target.value)}
              />
              <Field
                label="Código de verificación"
                name="code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                minLength={6}
                maxLength={6}
                autoComplete="one-time-code"
                required
                value={verificationCode}
                onChange={(event) =>
                  setVerificationCode(event.target.value.replace(/\D/g, ''))
                }
              />
              <button className="button button-primary" disabled={busy}>
                {busy ? 'Verificando…' : 'Verificar correo'}
              </button>
            </form>
            <div className="switch-copy">
              <button
                className="text-button"
                type="button"
                disabled={busy}
                onClick={handleResendVerification}
              >
                Reenviar código
              </button>
              <span aria-hidden="true"> · </span>
              <button className="text-button" onClick={() => showScreen('login')}>
                Volver a iniciar sesión
              </button>
            </div>
          </div>
        ) : screen === 'forgot' ? (
          <div className="auth-content">
            <p className="eyebrow">Recuperación de acceso</p>
            <h1>¿Olvidaste tu contraseña?</h1>
            <p className="muted">
              Enviaremos un enlace temporal si el correo está registrado.
            </p>
            <form className="form-stack" onSubmit={handleForgotPassword}>
              <Field
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={forgotEmail}
                onChange={(event) => setForgotEmail(event.target.value)}
              />
              <button className="button button-primary" disabled={busy}>
                {busy ? 'Enviando…' : 'Enviar enlace'}
              </button>
            </form>
            <p className="switch-copy">
              <button className="text-button" onClick={() => showScreen('login')}>
                Volver a iniciar sesión
              </button>
            </p>
          </div>
        ) : screen === 'reset' ? (
          <div className="auth-content">
            <p className="eyebrow">Nueva contraseña</p>
            <h1>Recupera tu cuenta</h1>
            <p className="muted">El enlace es temporal y solo puede utilizarse una vez.</p>
            {resetToken ? (
              <form className="form-stack" onSubmit={handleResetPassword}>
                <Field
                  label="Nueva contraseña"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
                <Field
                  label="Confirmar contraseña"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
                <button className="button button-primary" disabled={busy}>
                  {busy ? 'Actualizando…' : 'Guardar contraseña'}
                </button>
              </form>
            ) : (
              <p className="inline-error">
                El enlace no contiene un token. Solicita uno nuevo.
              </p>
            )}
            <p className="switch-copy">
              <button className="text-button" onClick={() => showScreen('forgot')}>
                Solicitar otro enlace
              </button>
            </p>
          </div>
        ) : (
          <div className="auth-content">
            <p className="eyebrow">Bienvenido</p>
            <h1>Accede a tu cuenta</h1>
            <p className="muted">Inicia sesión para administrar tu perfil.</p>
            <form className="form-stack" onSubmit={handleLogin}>
              <Field
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={loginForm.email}
                onChange={(event) =>
                  setLoginForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
              />
              <Field
                label="Contraseña"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={loginForm.password}
                onChange={(event) =>
                  setLoginForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
              />
              <div className="forgot-row">
                <button
                  className="text-button"
                  type="button"
                  onClick={() => {
                    setForgotEmail(loginForm.email)
                    showScreen('forgot')
                  }}
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              <button className="button button-primary" disabled={busy}>
                {busy ? 'Ingresando…' : 'Iniciar sesión'}
              </button>
            </form>
            <p className="switch-copy">
              ¿Aún no tienes cuenta?{' '}
              <button className="text-button" onClick={() => showScreen('register')}>
                Regístrate
              </button>
            </p>
            <p className="switch-copy verification-link">
              <button
                className="text-button"
                onClick={() => {
                  setVerifyEmail(loginForm.email)
                  showScreen('verify')
                }}
              >
                Verificar mi correo
              </button>
            </p>
          </div>
        )}

        {feedback && (
          <p
            className={`feedback feedback-${feedback.type}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            {feedback.text}
          </p>
        )}
      </section>

      <footer className="site-footer">
        <span>Protegemos el acceso a tu cuenta y tus datos.</span>
        <span>© {currentYear} Sistema Seguro</span>
      </footer>
    </main>
  )
}

export default App
