import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(name, email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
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
        <h1>One private place<br />for your family.</h1>
        <p>Pair a phone in seconds. Then watch live updates arrive while the internet is on.</p>
        <ul className="auth-points">
          <li><Icon name="wifi" size={17} /> Live socket updates</li>
          <li><Icon name="phone" size={17} /> Call logs and recordings</li>
          <li><Icon name="video" size={17} /> Photo and video viewer</li>
          <li><Icon name="bell" size={17} /> GPS and internet alerts</li>
        </ul>
      </section>
      <form className="card auth-card" onSubmit={handleSubmit}>
        <span className="eyebrow">Get started</span>
        <h2 className="auth-title">Create account</h2>
        <p className="auth-sub">It takes less than a minute.</p>
        {error && <div className="banner error">{error}</div>}
        <label className="field">
          <span>Name</span>
          <input className="form-input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="field">
          <span>Email</span>
          <input className="form-input" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">
          <span>Password</span>
          <input className="form-input" type="password" placeholder="Create a password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button className="btn btn-primary full auth-submit" type="submit" disabled={busy}>
          {busy ? <span className="spinner" /> : <Icon name="user" size={16} />} Create account
        </button>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
