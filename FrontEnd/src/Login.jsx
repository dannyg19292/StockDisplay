import { useState } from 'react';
import './Login.css';

// These routes need to be forwarded to Flask by your dev proxy
// (see the note about vite.config.js).
const LOGIN_URL = '/login';
const CREATE_USER_URL = '/create_user';

// The backend generates and stores the password salt securely.
// The backend reads request.form, so send URL-encoded form data (not JSON).
async function postForm(url, fields) {
  let response;

  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams(fields)
    });
  } catch (error) {
    console.error('Fetch error:', error);
    throw new Error('Cannot connect to Flask backend.');
  }

  // Read the response as text so we can see exactly what Flask returned.
  const responseText = await response.text();

  console.log('Request URL:', url);
  console.log('HTTP Status:', response.status);
  console.log('Server Response:', responseText);

  try {
    const data = JSON.parse(responseText);

    if (!response.ok) {
      throw new Error(data.error || `Server error: ${response.status}`);
    }

    return data;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(
        `Server returned non-JSON data (HTTP ${response.status}). Check the Flask terminal.`
      );
    }

    throw error;
  }
}

// Mirrors valid_password() in user.py so people get feedback before submitting.
function passwordProblem(password, { username, firstName, lastName }) {
  if (password.length < 8) {
    return 'Password must be at least 8 characters.';
  }

  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password needs a lowercase letter, an uppercase letter and a number.';
  }

  const lower = password.toLowerCase();

  if (
    [username, firstName, lastName].some(
      value => value && lower.includes(value.toLowerCase())
    )
  ) {
    return 'Password can\u2019t contain your name or username.';
  }

  return '';
}

const emptyForm = {
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  password: ''
};

function Login({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSignup = mode === 'signup';

  function updateField(field) {
    return event => {
      setForm(previous => ({ ...previous, [field]: event.target.value }));
    };
  }

  function switchMode() {
    setMode(isSignup ? 'login' : 'signup');
    setError('');
    setShowPassword(false);
  }

  async function logIn(username, password) {
    const data = await postForm(LOGIN_URL, { username, password });

    if (data.status !== 1) {
      throw new Error('Incorrect username or password.');
    }

    onLogin(data.jwt);
  }

  async function createAccount() {
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const username = form.username.trim();
    const email = form.email.trim();

    // Send account information to Flask.
    const data = await postForm(CREATE_USER_URL, {
        first_name: firstName,
        last_name: lastName,
        username: username,
        email_address: email,
        password: form.password
    });

    // Check whether account creation succeeded.
    if (data.status !== 1) {
    const errors = {
      2: 'Username already exists.',
      3: 'Email address already exists.',
      4: 'Password does not meet the requirements.',
      5: 'Please fill in all fields.',
      6: 'Invalid email address.'
    };

    throw new Error(errors[data.status] || 'Could not create account.');
  }

    // Account successfully created. Log them in.
    await logIn(username, form.password);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      if (isSignup) {
        await createAccount();
      } else {
        await logIn(form.username.trim(), form.password);
      }
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <aside className="login-brand" aria-hidden="true">
        <p className="login-tagline">
          Your watchlist and price history, ready when you are.
        </p>

        <svg
          className="login-sparkline"
          viewBox="0 0 400 200"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4ade80" stopOpacity="0.22" />
              <stop offset="1" stopColor="#4ade80" stopOpacity="0" />
            </linearGradient>
          </defs>

          <path
            className="sparkline-area"
            d="M0 150 L30 140 L60 148 L90 120 L120 128 L150 100 L180 112 L210 80 L240 92 L270 60 L300 72 L330 44 L360 52 L400 28 L400 200 L0 200 Z"
            fill="url(#sparkFill)"
          />

          <path
            className="sparkline-line"
            d="M0 150 L30 140 L60 148 L90 120 L120 128 L150 100 L180 112 L210 80 L240 92 L270 60 L300 72 L330 44 L360 52 L400 28"
            pathLength="1"
            fill="none"
            stroke="#4ade80"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </aside>

      <main className="login-panel">
        <div className="login-box">
          <p className="login-wordmark">StockDisplay</p>

          <h1>{isSignup ? 'Create your account' : 'Log in'}</h1>

          <form className="login-form" onSubmit={handleSubmit}>
            {isSignup && (
              <div className="login-name-row">
                <div className="login-field">
                  <label htmlFor="first-name">First name</label>
                  <input
                    id="first-name"
                    type="text"
                    autoComplete="given-name"
                    value={form.firstName}
                    onChange={updateField('firstName')}
                    required
                  />
                </div>

                <div className="login-field">
                  <label htmlFor="last-name">Last name</label>
                  <input
                    id="last-name"
                    type="text"
                    autoComplete="family-name"
                    value={form.lastName}
                    onChange={updateField('lastName')}
                    required
                  />
                </div>
              </div>
            )}

            <div className="login-field">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck="false"
                value={form.username}
                onChange={updateField('username')}
                required
              />
            </div>

            {isSignup && (
              <div className="login-field">
                <label htmlFor="email">Email address</label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={form.email}
                  onChange={updateField('email')}
                  required
                />
              </div>
            )}

            <div className="login-field">
              <label htmlFor="password">Password</label>

              <div className="login-password">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  aria-describedby={isSignup ? 'password-hint' : undefined}
                  value={form.password}
                  onChange={updateField('password')}
                  required
                />

                <button
                  type="button"
                  className="login-toggle"
                  onClick={() => setShowPassword(previous => !previous)}
                  aria-pressed={showPassword}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {isSignup && (
                <p className="login-hint" id="password-hint">
                  At least 8 characters, with an uppercase letter, a lowercase
                  letter and a number. It can&rsquo;t contain your name or
                  username.
                </p>
              )}
            </div>

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="login-submit" disabled={isSubmitting}>
              {isSubmitting
                ? isSignup
                  ? 'Creating account...'
                  : 'Logging in...'
                : isSignup
                  ? 'Create account'
                  : 'Log in'}
            </button>
          </form>

          <p className="login-switch">
            {isSignup ? 'Already have an account?' : 'New to StockDisplay?'}{' '}
            <button type="button" onClick={switchMode}>
              {isSignup ? 'Log in' : 'Create an account'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}

export default Login;