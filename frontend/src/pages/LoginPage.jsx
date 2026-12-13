import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, ArrowLeft, AlertCircle } from 'lucide-react';
import Logo from '../components/Logo';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { normalizeErrorMessage } from '../utils/formatters';

export default function LoginPage() {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { login, register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const destination = location.state?.from?.pathname || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, navigate, destination]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!username.trim() || !password) {
      setErrorMessage('Please enter both your username and password.');
      return;
    }

    if (mode === 'register' && password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await register({
          username,
          email: email.trim() || undefined,
          full_name: fullName.trim() || undefined,
          password,
        });
        toast.success('Workspace created and signed in.');
      } else {
        await login(username, password);
        toast.success('Signed in successfully.');
      }
      navigate(destination, { replace: true });
    } catch (err) {
      const msg =
        err.response?.status === 401
          ? 'Invalid username or password. Please verify your credentials and try again.'
          : normalizeErrorMessage(
              err,
              mode === 'register'
                ? 'Unable to create account. Please verify your details.'
                : 'Unable to sign in. Please check your connection.'
            );
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoCredentials = () => {
    setMode('login');
    setUsername('briefready_demo');
    setPassword('BriefReady@123');
    setErrorMessage('');
  };

  return (
    <div className="relative min-h-screen bg-[#0B0C10] text-[#C5C6C7] flex flex-col justify-between px-4 py-8 sm:px-6 overflow-hidden">
      {/* Subtle radial cyan glow behind auth card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[#66FCF1]/[0.06] blur-3xl"
      />

      <div className="relative max-w-md w-full mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-[#C5C6C7] hover:text-[#66FCF1] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>

      <div className="relative max-w-md w-full mx-auto my-auto py-8">
        <div className="bg-[#131A22] border border-[#66FCF1]/20 rounded-2xl p-8 shadow-elevated">
          <div className="mb-6">
            <Logo />
            <h1 className="mt-6 text-2xl font-bold tracking-tight text-white">
              {mode === 'login' ? 'Welcome Back' : 'Create Your Workspace'}
            </h1>
            <p className="mt-1.5 text-sm text-[#C5C6C7]">
              {mode === 'login'
                ? 'Log in to continue managing your project briefs.'
                : 'Register a private workspace to persist briefs and client portals.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0C10] border border-[#232D3B] mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'login'
                  ? 'bg-[#1F2833] text-[#66FCF1] border border-[#66FCF1]/30'
                  : 'text-[#8B96A5] hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage('');
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'register'
                  ? 'bg-[#1F2833] text-[#66FCF1] border border-[#66FCF1]/30'
                  : 'text-[#8B96A5] hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-[#E27D7D]/15 border border-[#E27D7D]/40 flex items-start gap-2.5 text-[#E27D7D] text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="full-name"
                    className="block text-xs font-medium text-[#C5C6C7] mb-1.5"
                  >
                    Full Name <span className="text-[#8B96A5]">(Optional)</span>
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    disabled={submitting}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-[#232D3B] text-sm text-white placeholder:text-[#8B96A5]/60 focus:outline-none focus:border-[#66FCF1] focus:ring-2 focus:ring-[#66FCF1]/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-medium text-[#C5C6C7] mb-1.5"
                  >
                    Work Email <span className="text-[#8B96A5]">(Optional)</span>
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jane@agency.com"
                    disabled={submitting}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-[#232D3B] text-sm text-white placeholder:text-[#8B96A5]/60 focus:outline-none focus:border-[#66FCF1] focus:ring-2 focus:ring-[#66FCF1]/20"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="username"
                className="block text-xs font-medium text-[#C5C6C7] mb-1.5"
              >
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                disabled={submitting}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C10] border border-[#232D3B] text-sm text-white placeholder:text-[#8B96A5]/60 focus:outline-none focus:border-[#66FCF1] focus:ring-2 focus:ring-[#66FCF1]/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-[#C5C6C7] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
                  disabled={submitting}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#0B0C10] border border-[#232D3B] text-sm text-white placeholder:text-[#8B96A5]/60 focus:outline-none focus:border-[#66FCF1] focus:ring-2 focus:ring-[#66FCF1]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-[#8B96A5] hover:text-white"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" loading={submitting} className="w-full mt-2">
              {submitting
                ? mode === 'register'
                  ? 'Creating workspace...'
                  : 'Signing in...'
                : mode === 'register'
                  ? 'Create Workspace'
                  : 'Log In'}
            </Button>
          </form>

          {/* Demo Helper Box */}
          <div className="mt-6 pt-5 border-t border-[#232D3B] flex items-center justify-between gap-2 text-xs text-[#8B96A5]">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#C5C6C7]">Demo:</span>
              <code className="bg-[#0B0C10] border border-[#232D3B] px-2 py-0.5 rounded-md text-[#C5C6C7]">
                briefready_demo
              </code>
            </div>
            <button
              type="button"
              onClick={fillDemoCredentials}
              className="text-[#66FCF1] font-semibold hover:text-[#45A29E] hover:underline"
            >
              Fill Demo
            </button>
          </div>
        </div>
      </div>

      <div className="relative text-center text-xs text-[#8B96A5]">
        BriefReady — No-Guess Mode Requirement Analysis
      </div>
    </div>
  );
}
