import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-visual">
        <div className="auth-brand">
          <div className="brand-mark"><Icon name="pin" size={24} /></div>
          <span>Family Locator</span>
        </div>
        <h1>Your family,<br />always in view.</h1>
        <p>Live location, camera, calls and messages in one private control center.</p>
        <ul className="auth-points">
          <li><Icon name="pin" size={17} /> Live location on the map</li>
          <li><Icon name="camera" size={17} /> Camera live view and capture</li>
          <li><Icon name="mic" size={17} /> Live call audio and recordings</li>
          <li><Icon name="folder" size={17} /> Files, photos, music and video</li>
        </ul>
      </section>
      <form className="card auth-card" onSubmit={handleSubmit}>
        <span className="eyebrow">Welcome back</span>
        <h2 className="auth-title">Sign in</h2>
        <p className="auth-sub">Use the account that owns your paired phones.</p>
        {error && <div className="banner error">{error}</div>}
        <label className="field">
          <span>Email</span>
          <input className="form-input" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Password</span>
          <input className="form-input" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button className="btn btn-primary full auth-submit" type="submit" disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="lock" size={16} />} Sign in
        </button>
        <p className="auth-switch">
          No account? <Link to="/register">Create one</Link>
        </p>
      </form>
    </div>
  );
}
