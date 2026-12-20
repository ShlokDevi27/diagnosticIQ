import { useState } from "react";

import { api } from "../api.js";

export default function LoginPage({ onLogin }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const data = await api("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });
      onLogin(data.session);
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="login-wrap">
      <section className="panel login-card">
        <h1>DiagnosticIQ</h1>
        <p className="muted">Sign in with username, email, or mobile.</p>
        {error ? <div className="alert error">{error}</div> : null}
        <form onSubmit={onSubmit}>
          <label className="field">
            Username, email, or mobile
            <input value={identifier} onChange={(event) => setIdentifier(event.target.value)} required />
          </label>
          <label className="field">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
