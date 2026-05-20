import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [resetUrl, setResetUrl] = useState('');
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setResetUrl('');
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      setMessage(res.data.message);
      if (res.data.resetUrl) setResetUrl(res.data.resetUrl);
    } catch (err) {
      setError(err.response?.data?.errors?.[0]?.msg || err.response?.data?.message || 'Could not send reset email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">T</div>
          <h1>Team<span>Task</span></h1>
        </div>
        <h2 className="auth-title">Reset password</h2>
        <p className="auth-subtitle">Enter your email to generate a reset link.</p>
        {error && <div className="alert-error">{error}</div>}
        {message && <div className="alert-success">{message}</div>}
        {resetUrl && (
          <div className="dev-reset-link">
            <div className="form-label">Local reset link</div>
            <Link to={new URL(resetUrl).pathname}>{resetUrl}</Link>
          </div>
        )}
        <form onSubmit={submit}>
          <div className="form-group">
            <label className="form-label" htmlFor="forgot-email">Email</label>
            <input id="forgot-email" type="email" className="form-input" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            {loading ? 'Preparing...' : 'Send Reset Link'}
          </button>
        </form>
        <div className="auth-footer"><Link to="/login">Back to sign in</Link></div>
      </div>
    </div>
  );
}
