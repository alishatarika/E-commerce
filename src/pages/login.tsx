import { useForm } from 'react-hook-form';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setToken, setUser, getUser, AUTH_CHANGE_EVENT } from '../utils/auth';

function extractError(detail: unknown, fallback: string): string {
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const first = detail[0];
    if (first?.msg) return first.msg as string;
  }
  return fallback;
}

type LoginFormInputs = {
  identifier: string;
  password: string;
};

export default function Login() {
  const navigate = useNavigate();

  const [generalError, setGeneralError]     = useState('');
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [sendingOtp, setSendingOtp]           = useState(false);
  const [showPassword, setShowPassword]       = useState(false);

  useEffect(() => {
    if (getUser()) navigate('/', { replace: true });
  }, [navigate]);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInputs>({ mode: 'onTouched' });

  const onSubmit = async (data: LoginFormInputs) => {
    setGeneralError('');
    setUnverifiedEmail('');

    try {
      const response = await fetch('http://localhost:8000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: data.identifier,
          password:   data.password,
          remember:   false,
        }),
        credentials: 'include',
      });

      const result = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          const msg = extractError(result.detail, 'User is not verified.');
          if (msg.toLowerCase().includes('not verified')) {
            setUnverifiedEmail(data.identifier);
          } else {
            setGeneralError(msg);
          }
          return;
        }
        setGeneralError(extractError(result.detail, 'Login failed. Please try again.'));
        return;
      }

      if (result.access_token) {
        setToken(result.access_token);
        setUser(result.user);
      }

      window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
      navigate('/');
    } catch {
      setGeneralError('Unable to reach the server. Check your connection.');
    }
  };

  const handleVerifyClick = async () => {
    if (!unverifiedEmail) return;
    setSendingOtp(true);
    try {
      await fetch('http://localhost:8000/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: unverifiedEmail }),
        credentials: 'include',
      });
      navigate('/verify-otp', {
        state: {
          email:    unverifiedEmail,
          password: getValues('password'),
        },
      });
    } catch {
      setGeneralError('Failed to send OTP. Try again.');
    } finally {
      setSendingOtp(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <div className="w-full max-w-md bg-white shadow-md rounded-xl p-8">

        <h2 className="text-center text-2xl font-bold text-gray-800 mb-2">
          Login
        </h2>
        <p className="text-center text-sm text-gray-500 mb-6">
          Enter your credentials to continue
        </p>

        {/* ── Unverified Email Banner ── */}
        {unverifiedEmail && (
          <div
            style={{
              background:    '#fffbeb',
              border:        '1px solid #fde68a',
              borderRadius:  '8px',
              padding:       '14px 16px',
              marginBottom:  '16px',
            }}
          >
            <p style={{ margin: '0 0 6px', fontWeight: 600, color: '#92400e', fontSize: '14px' }}>
              User is not verified
            </p>
            <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#78350f' }}>
              Please verify your email to log in.
            </p>
            <button
              type="button"
              onClick={handleVerifyClick}
              disabled={sendingOtp}
              style={{
                padding:      '7px 14px',
                background:   '#2563eb',
                color:        '#fff',
                border:       'none',
                borderRadius: '6px',
                cursor:       sendingOtp ? 'not-allowed' : 'pointer',
                fontSize:     '13px',
                fontWeight:   500,
              }}
            >
              {sendingOtp ? 'Sending...' : 'Verify OTP →'}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">

          {/* ── Identifier ── */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Username or Email
            </label>
            <input
              className={`w-full border rounded-md px-3 py-2 outline-none transition ${
                errors.identifier
                  ? 'border-red-500 focus:border-red-500'
                  : 'border-gray-300 focus:border-blue-500'
              }`}
              placeholder="Enter username or email"
              onFocus={() => { setGeneralError(''); setUnverifiedEmail(''); }}
              {...register('identifier', {
                required:  'Username or Email is required',
                minLength: { value: 3, message: 'Must be at least 3 characters' },
              })}
            />
            {errors.identifier && (
              <p className="text-red-500 text-xs mt-1">{errors.identifier.message}</p>
            )}
          </div>

          {/* ── Password ── */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                className={`w-full border rounded-md px-3 py-2 outline-none transition pr-16 ${
                  errors.password
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-gray-300 focus:border-blue-500'
                }`}
                placeholder="Enter password"
                onFocus={() => setGeneralError('')}
                {...register('password', {
                  required:  'Password is required',
                  minLength: { value: 6, message: 'Password must be at least 6 characters' },
                })}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-sm text-gray-500 hover:text-gray-700 transition"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            {errors.password && (
              <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>
            )}
          </div>

          {/* ── Forgot Password ── */}
          <div className="text-right -mt-3">
            <button
              type="button"
              onClick={() => navigate('/forgot-password')}
              className="text-sm text-blue-600 hover:text-blue-700 transition"
            >
              Forgot Password?
            </button>
          </div>

          {/* ── General Error ── */}
          {generalError && (
            <p className="text-red-600 text-sm text-center font-medium">{generalError}</p>
          )}

          {/* ── Submit ── */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-blue-600 text-white py-2 rounded-md hover:bg-blue-700 transition disabled:opacity-50 font-semibold"
          >
            {isSubmitting ? 'Logging in...' : 'Login'}
          </button>

          {/* ── Register Link ── */}
          <p className="text-center text-sm text-gray-500">
            Don't have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('/register')}
              className="text-blue-600 font-semibold hover:text-blue-700 transition"
            >
              Register
            </button>
          </p>

        </form>
      </div>
    </div>
  );
}