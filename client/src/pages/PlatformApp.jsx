import { useEffect, useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";

import { api } from "../api.js";

export default function PlatformApp({ session, onLogout }) {
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    onLogout();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          DiagnosticIQ
          <span>Platform</span>
        </div>
        <nav className="nav">
          <NavLink to="/platform" end>
            Tenants
          </NavLink>
          <button className="linkish" type="button" onClick={logout}>
            Sign out
          </button>
        </nav>
        <p className="muted">{session.username}</p>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<TenantsPage />} />
        </Routes>
      </main>
    </div>
  );
}

function TenantsPage() {
  const [tenants, setTenants] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    legalName: "",
    slug: "",
    addressLine: "",
    city: "",
    state: "",
    pincode: "",
    gstin: "",
    email: "",
    phone: "",
    adminUsername: "",
    adminPassword: "",
  });

  async function load() {
    const data = await api("/platform/tenants");
    setTenants(data.tenants);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/platform/tenants", { method: "POST", body: JSON.stringify(form) });
      setForm({
        legalName: "",
        slug: "",
        addressLine: "",
        city: "",
        state: "",
        pincode: "",
        gstin: "",
        email: "",
        phone: "",
        adminUsername: "",
        adminPassword: "",
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <div className="topbar">
        <div>
          <h1>Tenants</h1>
          <p className="muted">Each distributor gets an isolated workspace.</p>
        </div>
      </div>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="grid-2">
        <section className="panel">
          <table>
            <thead>
              <tr>
                <th>Distributor</th>
                <th>State</th>
                <th>GSTIN</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((tenant) => (
                <tr key={tenant._id}>
                  <td>{tenant.legalName}</td>
                  <td>{tenant.state}</td>
                  <td>{tenant.gstin}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="panel">
          <h2>Add tenant</h2>
          <form onSubmit={onSubmit}>
            {Object.entries(form).map(([key, value]) => (
              <label className="field" key={key}>
                {key}
                <input
                  type={key.toLowerCase().includes("password") ? "password" : "text"}
                  value={value}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                  required
                />
              </label>
            ))}
            <button className="btn" type="submit">
              Create tenant
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
