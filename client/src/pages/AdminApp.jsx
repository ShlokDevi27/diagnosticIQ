import { Fragment, useEffect, useState } from "react";
import { NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";

import { api } from "../api.js";

export default function AdminApp({ session, onLogout }) {
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    onLogout();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          DiagnosticIQ
          <span>Company admin</span>
        </div>
        <nav className="nav">
          <NavLink to="/admin" end>
            Overview
          </NavLink>
          <NavLink to="/admin/customers">Customers</NavLink>
          <NavLink to="/admin/machines">Machines</NavLink>
          <NavLink to="/admin/reagents">Reagents</NavLink>
          <NavLink to="/admin/orders">Orders</NavLink>
          <NavLink to="/admin/outbox">Outbox</NavLink>
          <button className="linkish" type="button" onClick={logout}>
            Sign out
          </button>
        </nav>
        <p>{session.username}</p>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CustomerDetail />} />
          <Route path="/machines" element={<Machines />} />
          <Route path="/reagents" element={<Reagents />} />
          <Route path="/reagents/:id" element={<ReagentDetail />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/outbox" element={<Outbox />} />
        </Routes>
      </main>
    </div>
  );
}

function PageHead({ title, subtitle, actions }) {
  return (
    <div className="topbar">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="row-actions">{actions}</div> : null}
    </div>
  );
}

function Fact({ label, value }) {
  return (
    <div className="fact">
      <span className="muted">{label}</span>
      <strong>{value || "—"}</strong>
    </div>
  );
}

function todayDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function currentPackRate(rates, packId) {
  const onDate = todayDate();
  return (
    rates
      .filter((row) => String(row.packId) === String(packId))
      .filter((row) => row.effectiveFrom <= onDate && (!row.effectiveUntil || !(row.effectiveUntil < onDate)))
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null
  );
}

function groupByName(rows, key) {
  const groups = [];
  const index = new Map();
  for (const row of rows) {
    const name = row[key] || "Unknown";
    if (!index.has(name)) {
      const group = { name, rows: [] };
      index.set(name, group);
      groups.push(group);
    }
    index.get(name).rows.push(row);
  }
  return groups;
}

function rupees(value) {
  return value ? `₹${value}` : "—";
}

function Overview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);
  if (error) return <div className="alert error">{error}</div>;
  if (!data) return <p className="muted">Loading overview…</p>;
  return (
    <>
      <div className="topbar">
        <div>
          <h1>{data.tenant.legalName}</h1>
          <p className="muted">
            {data.tenant.city}, {data.tenant.state}
          </p>
        </div>
      </div>
      <div className="stats">
        <div className="panel stat">
          <span className="muted">Customers</span>
          <strong>{data.customers}</strong>
        </div>
        <div className="panel stat">
          <span className="muted">Orders</span>
          <strong>{data.orders}</strong>
        </div>
        <div className="panel stat">
          <span className="muted">Reagents</span>
          <strong>{data.reagents}</strong>
        </div>
      </div>
    </>
  );
}

const emptyCustomerForm = {
  code: "",
  legalName: "",
  customerType: "Independent lab",
  gstin: "",
  contactName: "",
  contactEmail: "",
  contactMobile: "",
  addressLine: "",
  city: "",
  state: "",
  pincode: "",
  shippingAddressLine: "",
  shippingCity: "",
  shippingState: "",
  shippingPincode: "",
  username: "",
  password: "",
};

function Customers() {
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState("");
  const [sameShipping, setSameShipping] = useState(true);
  const [form, setForm] = useState(emptyCustomerForm);
  const [adding, setAdding] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const navigate = useNavigate();

  async function load() {
    const data = await api("/admin/customers");
    setCustomers(data.customers);
    setLoaded(true);
  }

  useEffect(() => {
    load().catch((err) => {
      setError(err.message);
      setLoaded(true);
    });
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      const payload = sameShipping
        ? {
            ...form,
            shippingAddressLine: "",
            shippingCity: "",
            shippingState: "",
            shippingPincode: "",
          }
        : form;
      await api("/admin/customers", { method: "POST", body: JSON.stringify(payload) });
      setForm(emptyCustomerForm);
      setSameShipping(true);
      setAdding(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function setField(key, value) {
    setForm({ ...form, [key]: value });
  }

  function cancelAdd() {
    setAdding(false);
    setForm(emptyCustomerForm);
    setSameShipping(true);
    setError("");
  }

  return (
    <>
      <PageHead
        title="Customers"
        actions={
          adding ? null : (
            <button className="btn" type="button" onClick={() => setAdding(true)}>
              Add customer
            </button>
          )
        }
      />
      {error ? <div className="alert error">{error}</div> : null}
      <div className="stack">
        {adding ? (
          <section className="panel form-sheet wide">
            <h2>Add customer</h2>
            <form className="form-grid" onSubmit={onSubmit}>
              <label className="field">
                Code
                <input value={form.code} onChange={(event) => setField("code", event.target.value)} required />
              </label>
              <label className="field">
                Customer type
                <input
                  value={form.customerType}
                  onChange={(event) => setField("customerType", event.target.value)}
                  required
                />
              </label>
              <label className="field span-2">
                Legal name
                <input value={form.legalName} onChange={(event) => setField("legalName", event.target.value)} required />
              </label>
              <label className="field">
                GSTIN
                <input value={form.gstin} onChange={(event) => setField("gstin", event.target.value)} />
              </label>
              <label className="field">
                Contact name
                <input
                  value={form.contactName}
                  onChange={(event) => setField("contactName", event.target.value)}
                  required
                />
              </label>
              <label className="field">
                Contact email
                <input value={form.contactEmail} onChange={(event) => setField("contactEmail", event.target.value)} />
              </label>
              <label className="field">
                Contact mobile
                <input value={form.contactMobile} onChange={(event) => setField("contactMobile", event.target.value)} />
              </label>
              <h3>Portal login</h3>
              <label className="field">
                Username
                <input value={form.username} onChange={(event) => setField("username", event.target.value)} required />
              </label>
              <label className="field">
                Password
                <input
                  type="password"
                  value={form.password}
                  onChange={(event) => setField("password", event.target.value)}
                  minLength={8}
                  required
                />
              </label>
              <h3>Billing address</h3>
              <label className="field span-2">
                Address
                <input
                  value={form.addressLine}
                  onChange={(event) => setField("addressLine", event.target.value)}
                  required
                />
              </label>
              <label className="field">
                City
                <input value={form.city} onChange={(event) => setField("city", event.target.value)} required />
              </label>
              <label className="field">
                State
                <input value={form.state} onChange={(event) => setField("state", event.target.value)} required />
              </label>
              <label className="field">
                Pincode
                <input value={form.pincode} onChange={(event) => setField("pincode", event.target.value)} required />
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={sameShipping}
                  onChange={(event) => setSameShipping(event.target.checked)}
                />
                Shipping address is the same as billing
              </label>
              {sameShipping ? null : (
                <>
                  <h3>Shipping address</h3>
                  <label className="field span-2">
                    Address
                    <input
                      value={form.shippingAddressLine}
                      onChange={(event) => setField("shippingAddressLine", event.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    City
                    <input
                      value={form.shippingCity}
                      onChange={(event) => setField("shippingCity", event.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    State
                    <input
                      value={form.shippingState}
                      onChange={(event) => setField("shippingState", event.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    Pincode
                    <input
                      value={form.shippingPincode}
                      onChange={(event) => setField("shippingPincode", event.target.value)}
                      required
                    />
                  </label>
                </>
              )}
              <div className="form-actions">
                <button className="btn" type="submit">
                  Save customer
                </button>
                <button className="btn secondary" type="button" onClick={cancelAdd}>
                  Cancel
                </button>
              </div>
            </form>
          </section>
        ) : null}
        <section className="panel">
          {!loaded ? <p className="muted">Loading customers…</p> : null}
          {loaded && customers.length === 0 ? (
            <p className="muted">No customers yet. Add the first lab to start ordering.</p>
          ) : null}
          <table className="dense-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Lab</th>
                <th>Type</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr
                  key={customer._id}
                  className="clickable"
                  onClick={() => navigate(`/admin/customers/${customer._id}`)}
                >
                  <td>{customer.code}</td>
                  <td>{customer.legalName}</td>
                  <td>{customer.customerType}</td>
                  <td>
                    <span className={customer.isActive ? "pill" : "pill off"}>
                      {customer.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}

function addressValues(row) {
  return {
    addressLine: row?.addressLine ?? "",
    city: row?.city ?? "",
    state: row?.state ?? "",
    pincode: row?.pincode ?? "",
  };
}

function AddressForm({ title, value, onSave, onCancel }) {
  const [form, setForm] = useState(value);
  const [saving, setSaving] = useState(false);
  const savedKey = `${value.addressLine}|${value.city}|${value.state}|${value.pincode}`;

  useEffect(() => {
    setForm(value);
  }, [savedKey]);

  async function onSubmit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel form-sheet">
      <h2>{title}</h2>
      <form className="form-grid" onSubmit={onSubmit}>
        <label className="field span-2">
          Address
          <input
            value={form.addressLine}
            onChange={(event) => setForm({ ...form, addressLine: event.target.value })}
            required
          />
        </label>
        <label className="field">
          City
          <input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} required />
        </label>
        <label className="field">
          State
          <input value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} required />
        </label>
        <label className="field">
          Pincode
          <input
            value={form.pincode}
            onChange={(event) => setForm({ ...form, pincode: event.target.value })}
            required
          />
        </label>
        <div className="form-actions">
          <button className="btn" type="submit" disabled={saving}>
            Save {title.toLowerCase()}
          </button>
          {onCancel ? (
            <button className="btn secondary" type="button" onClick={onCancel}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}

function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState({ code: "", legalName: "", customerType: "", gstin: "" });
  const [contactForm, setContactForm] = useState({ role: "Accounts", name: "", email: "", mobile: "" });
  const [editingContactId, setEditingContactId] = useState("");
  const [loginForm, setLoginForm] = useState({ username: "", password: "", email: "", mobile: "" });
  const [editingProfile, setEditingProfile] = useState(false);
  const [addingLogin, setAddingLogin] = useState(false);
  const [addingContact, setAddingContact] = useState(false);
  const [editingBilling, setEditingBilling] = useState(false);
  const [editingShipping, setEditingShipping] = useState(false);

  async function load() {
    const next = await api(`/admin/customers/${id}`);
    setData(next);
    setProfile({
      code: next.customer.code,
      legalName: next.customer.legalName,
      customerType: next.customer.customerType,
      gstin: next.customer.gstin ?? "",
    });
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [id]);

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    try {
      setData(await api(`/admin/customers/${id}`, { method: "PATCH", body: JSON.stringify(profile) }));
      setEditingProfile(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function setActive(isActive) {
    setError("");
    try {
      setData(
        await api(`/admin/customers/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        }),
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveContact(event) {
    event.preventDefault();
    setError("");
    try {
      if (editingContactId) {
        setData(
          await api(`/admin/customers/${id}/contacts/${editingContactId}`, {
            method: "PATCH",
            body: JSON.stringify(contactForm),
          }),
        );
      } else {
        setData(
          await api(`/admin/customers/${id}/contacts`, {
            method: "POST",
            body: JSON.stringify(contactForm),
          }),
        );
      }
      setContactForm({ role: "Accounts", name: "", email: "", mobile: "" });
      setEditingContactId("");
      setAddingContact(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeContact(contactId) {
    setError("");
    try {
      setData(await api(`/admin/customers/${id}/contacts/${contactId}`, { method: "DELETE" }));
      if (editingContactId === contactId) {
        setEditingContactId("");
        setContactForm({ role: "Accounts", name: "", email: "", mobile: "" });
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveLogin(event) {
    event.preventDefault();
    setError("");
    try {
      setData(
        await api(`/admin/customers/${id}/logins`, {
          method: "POST",
          body: JSON.stringify(loginForm),
        }),
      );
      setLoginForm({ username: "", password: "", email: "", mobile: "" });
      setAddingLogin(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveAddress(kind, address) {
    setError("");
    try {
      setData(
        await api(`/admin/customers/${id}/${kind}`, {
          method: "PATCH",
          body: JSON.stringify(address),
        }),
      );
      if (kind === "billing") setEditingBilling(false);
      if (kind === "shipping") setEditingShipping(false);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return error ? <div className="alert error">{error}</div> : <p className="muted">Loading customer…</p>;

  const billing = addressValues(data.branches[0]);
  const shipping = addressValues(data.addresses[0]);

  return (
    <>
      <div className="topbar">
        <div>
          <h1>{data.customer.legalName}</h1>
          <p className="muted">
            {data.customer.code} ·{" "}
            <span className={data.customer.isActive ? "pill" : "pill off"}>
              {data.customer.isActive ? "Active" : "Inactive"}
            </span>
          </p>
        </div>
        <div className="row-actions">
          <button className="btn secondary" type="button" onClick={() => navigate("/admin/customers")}>
            Back to list
          </button>
          {data.customer.isActive ? (
            <button className="btn danger" type="button" onClick={() => setActive(false)}>
              Deactivate
            </button>
          ) : (
            <button className="btn" type="button" onClick={() => setActive(true)}>
              Activate
            </button>
          )}
        </div>
      </div>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="stack">
        <section className="panel">
          <div className="panel-head">
            <h2>Customer details</h2>
            {editingProfile ? null : (
              <button className="btn secondary" type="button" onClick={() => setEditingProfile(true)}>
                Edit details
              </button>
            )}
          </div>
          {editingProfile ? (
            <form className="form-grid form-sheet wide" onSubmit={saveProfile}>
              <label className="field">
                Code
                <input
                  value={profile.code}
                  onChange={(event) => setProfile({ ...profile, code: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Customer type
                <input
                  value={profile.customerType}
                  onChange={(event) => setProfile({ ...profile, customerType: event.target.value })}
                  required
                />
              </label>
              <label className="field span-2">
                Legal name
                <input
                  value={profile.legalName}
                  onChange={(event) => setProfile({ ...profile, legalName: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                GSTIN
                <input
                  value={profile.gstin}
                  onChange={(event) => setProfile({ ...profile, gstin: event.target.value })}
                />
              </label>
              <div className="form-actions">
                <button className="btn" type="submit">
                  Save details
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setEditingProfile(false);
                    setProfile({
                      code: data.customer.code,
                      legalName: data.customer.legalName,
                      customerType: data.customer.customerType,
                      gstin: data.customer.gstin ?? "",
                    });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="facts">
              <Fact label="Code" value={data.customer.code} />
              <Fact label="Legal name" value={data.customer.legalName} />
              <Fact label="Customer type" value={data.customer.customerType} />
              <Fact label="GSTIN" value={data.customer.gstin} />
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Portal logins</h2>
            {addingLogin ? null : (
              <button className="btn secondary" type="button" onClick={() => setAddingLogin(true)}>
                Add login
              </button>
            )}
          </div>
          {(data.users ?? []).length === 0 ? <p className="muted">This lab has no portal login yet.</p> : null}
          {(data.users ?? []).map((user) => (
            <p key={user.id}>
              {user.username}
              {user.email ? ` · ${user.email}` : ""}
              {user.mobile ? ` · ${user.mobile}` : ""}
            </p>
          ))}
          {addingLogin ? (
            <form className="form-grid form-sheet" onSubmit={saveLogin}>
              <label className="field">
                Username
                <input
                  value={loginForm.username}
                  onChange={(event) => setLoginForm({ ...loginForm, username: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Password
                <input
                  type="password"
                  value={loginForm.password}
                  onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })}
                  minLength={8}
                  required
                />
              </label>
              <label className="field">
                Email
                <input
                  value={loginForm.email}
                  onChange={(event) => setLoginForm({ ...loginForm, email: event.target.value })}
                />
              </label>
              <label className="field">
                Mobile
                <input
                  value={loginForm.mobile}
                  onChange={(event) => setLoginForm({ ...loginForm, mobile: event.target.value })}
                />
              </label>
              <div className="form-actions">
                <button className="btn" type="submit">
                  Save login
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setAddingLogin(false);
                    setLoginForm({ username: "", password: "", email: "", mobile: "" });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Contacts</h2>
            {addingContact || editingContactId ? null : (
              <button
                className="btn secondary"
                type="button"
                onClick={() => {
                  setAddingContact(true);
                  setContactForm({ role: "Accounts", name: "", email: "", mobile: "" });
                }}
              >
                Add contact
              </button>
            )}
          </div>
          {data.contacts.map((contact) => (
            <article className="product" key={contact._id}>
              <strong>
                {contact.name} · {contact.role}
              </strong>
              <span className="muted">
                {contact.email || "No email"} · {contact.mobile || "No mobile"}
              </span>
              <div className="row-actions">
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setAddingContact(false);
                    setEditingContactId(contact._id);
                    setContactForm({
                      role: contact.role,
                      name: contact.name,
                      email: contact.email ?? "",
                      mobile: contact.mobile ?? "",
                    });
                  }}
                >
                  Edit
                </button>
                <button className="btn danger" type="button" onClick={() => removeContact(contact._id)}>
                  Remove
                </button>
              </div>
            </article>
          ))}
          {addingContact || editingContactId ? (
            <form className="form-grid form-sheet" onSubmit={saveContact}>
              <h3>{editingContactId ? "Edit contact" : "Add contact"}</h3>
              <label className="field">
                Role
                <input
                  value={contactForm.role}
                  onChange={(event) => setContactForm({ ...contactForm, role: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Name
                <input
                  value={contactForm.name}
                  onChange={(event) => setContactForm({ ...contactForm, name: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Email
                <input
                  value={contactForm.email}
                  onChange={(event) => setContactForm({ ...contactForm, email: event.target.value })}
                />
              </label>
              <label className="field">
                Mobile
                <input
                  value={contactForm.mobile}
                  onChange={(event) => setContactForm({ ...contactForm, mobile: event.target.value })}
                />
              </label>
              <div className="form-actions">
                <button className="btn" type="submit">
                  {editingContactId ? "Save contact" : "Add contact"}
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setEditingContactId("");
                    setAddingContact(false);
                    setContactForm({ role: "Accounts", name: "", email: "", mobile: "" });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
        </section>

        <div className="grid-2">
          {editingBilling ? (
            <AddressForm
              title="Billing address"
              value={billing}
              onSave={(address) => saveAddress("billing", address)}
              onCancel={() => setEditingBilling(false)}
            />
          ) : (
            <section className="panel">
              <div className="panel-head">
                <h2>Billing address</h2>
                <button className="btn secondary" type="button" onClick={() => setEditingBilling(true)}>
                  Edit
                </button>
              </div>
              <p>
                {billing.addressLine}
                <br />
                {billing.city}, {billing.state} {billing.pincode}
              </p>
            </section>
          )}
          {editingShipping ? (
            <AddressForm
              title="Shipping address"
              value={shipping}
              onSave={(address) => saveAddress("shipping", address)}
              onCancel={() => setEditingShipping(false)}
            />
          ) : (
            <section className="panel">
              <div className="panel-head">
                <h2>Shipping address</h2>
                <button className="btn secondary" type="button" onClick={() => setEditingShipping(true)}>
                  Edit
                </button>
              </div>
              <p>
                {shipping.addressLine}
                <br />
                {shipping.city}, {shipping.state} {shipping.pincode}
              </p>
            </section>
          )}
        </div>

        <section className="panel">
          <h2>Installed machines</h2>
          {data.machines.length === 0 ? <p className="muted">No machines installed yet.</p> : null}
          {data.machines.map((machine) => (
            <p key={machine._id}>
              {machine.modelName || "Unknown model"} · {machine.serialNumber || "No serial"} · {machine.ownershipType}
            </p>
          ))}
        </section>
      </div>
    </>
  );
}

function Machines() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    customerId: "",
    machineModelId: "",
    serialNumber: "",
    ownershipType: "Outright",
  });
  const [manufacturerName, setManufacturerName] = useState("");
  const [modelForm, setModelForm] = useState({ manufacturerId: "", name: "" });
  const [installing, setInstalling] = useState(false);
  const [addingManufacturer, setAddingManufacturer] = useState(false);
  const [addingModel, setAddingModel] = useState(false);
  const [query, setQuery] = useState("");
  const [customerFilter, setCustomerFilter] = useState("");
  const [manufacturerFilter, setManufacturerFilter] = useState("");
  const [ownershipFilter, setOwnershipFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  async function load() {
    setData(await api("/admin/machines"));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await api("/admin/machines", { method: "POST", body: JSON.stringify(form) });
      setForm({
        customerId: "",
        machineModelId: "",
        serialNumber: "",
        ownershipType: "Outright",
      });
      setInstalling(false);
      setPage(1);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addManufacturer(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/admin/manufacturers", { method: "POST", body: JSON.stringify({ name: manufacturerName }) });
      setManufacturerName("");
      setAddingManufacturer(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addModel(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/admin/machine-models", { method: "POST", body: JSON.stringify(modelForm) });
      setModelForm({ manufacturerId: "", name: "" });
      setAddingModel(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return <p className="muted">Loading machines…</p>;

  const catalog = data.manufacturers.map((manufacturer) => ({
    ...manufacturer,
    models: data.models.filter((model) => String(model.manufacturerId) === String(manufacturer._id)),
  }));
  const needle = query.trim().toLowerCase();
  const filteredMachines = data.machines
    .filter((machine) => {
      if (customerFilter && String(machine.customerId) !== customerFilter) return false;
      if (manufacturerFilter && machine.manufacturerName !== manufacturerFilter) return false;
      if (ownershipFilter && machine.ownershipType !== ownershipFilter) return false;
      if (!needle) return true;
      const haystack = [
        machine.customerName,
        machine.manufacturerName,
        machine.modelName,
        machine.serialNumber,
        machine.ownershipType,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    })
    .sort((a, b) =>
      `${a.customerName} ${a.manufacturerName} ${a.modelName} ${a.serialNumber}`.localeCompare(
        `${b.customerName} ${b.manufacturerName} ${b.modelName} ${b.serialNumber}`,
      ),
    );
  const pageCount = Math.max(1, Math.ceil(filteredMachines.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const pageMachines = filteredMachines.slice(pageStart, pageStart + pageSize);
  const filtersActive = Boolean(query || customerFilter || manufacturerFilter || ownershipFilter);

  function changeFilter(setter, value) {
    setter(value);
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setCustomerFilter("");
    setManufacturerFilter("");
    setOwnershipFilter("");
    setPage(1);
  }

  return (
    <>
      <PageHead
        title="Machines"
        actions={
          installing ? null : (
            <button className="btn" type="button" onClick={() => setInstalling(true)}>
              Install machine
            </button>
          )
        }
      />
      {error ? <div className="alert error">{error}</div> : null}
      <div className="stack">
        {installing ? (
          <section className="panel form-sheet">
            <h2>Install machine</h2>
            <form className="form-grid" onSubmit={onSubmit}>
              <label className="field span-2">
                Customer
                <select
                  value={form.customerId}
                  onChange={(event) => setForm({ ...form, customerId: event.target.value })}
                  required
                >
                  <option value="">Select</option>
                  {data.customers.map((customer) => (
                    <option key={customer._id} value={customer._id}>
                      {customer.legalName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field span-2">
                Model
                <select
                  value={form.machineModelId}
                  onChange={(event) => setForm({ ...form, machineModelId: event.target.value })}
                  required
                >
                  <option value="">Select</option>
                  {data.models.map((model) => (
                    <option key={model._id} value={model._id}>
                      {model.manufacturerName} {model.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Serial
                <input
                  value={form.serialNumber}
                  onChange={(event) => setForm({ ...form, serialNumber: event.target.value })}
                />
              </label>
              <label className="field">
                Ownership
                <select
                  value={form.ownershipType}
                  onChange={(event) => setForm({ ...form, ownershipType: event.target.value })}
                >
                  <option>Outright</option>
                  <option>Reagent Rental</option>
                </select>
              </label>
              <div className="form-actions">
                <button className="btn" type="submit">
                  Save installation
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setInstalling(false);
                    setForm({
                      customerId: "",
                      machineModelId: "",
                      serialNumber: "",
                      ownershipType: "Outright",
                    });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        ) : null}
        <section className="panel">
          <div className="filter-bar">
            <input
              aria-label="Search machines"
              value={query}
              onChange={(event) => changeFilter(setQuery, event.target.value)}
              placeholder="Search customer, model, or serial"
            />
            <select
              aria-label="Filter by customer"
              value={customerFilter}
              onChange={(event) => changeFilter(setCustomerFilter, event.target.value)}
            >
              <option value="">All customers</option>
              {data.customers.map((customer) => (
                <option key={customer._id} value={customer._id}>
                  {customer.legalName}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by manufacturer"
              value={manufacturerFilter}
              onChange={(event) => changeFilter(setManufacturerFilter, event.target.value)}
            >
              <option value="">All manufacturers</option>
              {data.manufacturers.map((manufacturer) => (
                <option key={manufacturer._id} value={manufacturer.name}>
                  {manufacturer.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by ownership"
              value={ownershipFilter}
              onChange={(event) => changeFilter(setOwnershipFilter, event.target.value)}
            >
              <option value="">All ownership</option>
              <option>Outright</option>
              <option>Reagent Rental</option>
            </select>
            <button className="btn secondary" type="button" onClick={clearFilters} disabled={!filtersActive}>
              Clear
            </button>
          </div>
          {data.machines.length === 0 ? (
            <p className="muted">No machines installed yet. Install the first analyzer to start the list.</p>
          ) : null}
          {data.machines.length > 0 && filteredMachines.length === 0 ? (
            <p className="muted">No machines match these filters. Clear filters to see the full list.</p>
          ) : null}
          {filteredMachines.length > 0 ? (
            <>
              <div className="table-wrap">
                <table className="dense-table machine-table">
                  <thead>
                    <tr>
                      <th className="sr-no">Sr no</th>
                      <th>Customer</th>
                      <th>Manufacturer</th>
                      <th>Model</th>
                      <th>Serial</th>
                      <th>Ownership</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageMachines.map((machine, index) => (
                      <tr key={machine._id}>
                        <td className="sr-no">{pageStart + index + 1}</td>
                        <td className="cell-strong">{machine.customerName}</td>
                        <td>{machine.manufacturerName}</td>
                        <td className="cell-strong">{machine.modelName}</td>
                        <td className="serial">{machine.serialNumber || "—"}</td>
                        <td>
                          <span className={machine.ownershipType === "Reagent Rental" ? "own-chip rental" : "own-chip"}>
                            {machine.ownershipType === "Reagent Rental" ? "Reagent rental" : machine.ownershipType}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pager">
                <p className="muted">
                  Showing {pageStart + 1}–{Math.min(pageStart + pageSize, filteredMachines.length)} of{" "}
                  {filteredMachines.length}
                </p>
                <div className="pager-controls">
                  <label className="pager-size">
                    Rows
                    <select
                      value={pageSize}
                      onChange={(event) => {
                        setPageSize(Number(event.target.value));
                        setPage(1);
                      }}
                    >
                      <option value={15}>15</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                    </select>
                  </label>
                  <div className="pager-nav">
                    <button
                      type="button"
                      aria-label="Previous page"
                      onClick={() => setPage(currentPage - 1)}
                      disabled={currentPage <= 1}
                    >
                      ‹
                    </button>
                    <span className="pager-page">
                      {currentPage} / {pageCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Next page"
                      onClick={() => setPage(currentPage + 1)}
                      disabled={currentPage >= pageCount}
                    >
                      ›
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Catalogue</h2>
            <div className="row-actions">
              {addingManufacturer ? null : (
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setAddingManufacturer(true);
                    setAddingModel(false);
                  }}
                >
                  Add manufacturer
                </button>
              )}
              {addingModel ? null : (
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setAddingModel(true);
                    setAddingManufacturer(false);
                  }}
                >
                  Add model
                </button>
              )}
            </div>
          </div>
          <div className={addingManufacturer || addingModel ? "workbench with-form" : "workbench"}>
            {addingManufacturer ? (
              <form className="form-sheet narrow" onSubmit={addManufacturer}>
                <h3>Add manufacturer</h3>
                <label className="field">
                  Name
                  <input
                    value={manufacturerName}
                    onChange={(event) => setManufacturerName(event.target.value)}
                    required
                  />
                </label>
                <div className="form-actions">
                  <button className="btn" type="submit">
                    Save manufacturer
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => {
                      setAddingManufacturer(false);
                      setManufacturerName("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
            {addingModel ? (
              <form className="form-grid form-sheet" onSubmit={addModel}>
                <h3>Add model</h3>
                <label className="field">
                  Manufacturer
                  <select
                    value={modelForm.manufacturerId}
                    onChange={(event) => setModelForm({ ...modelForm, manufacturerId: event.target.value })}
                    required
                  >
                    <option value="">Select</option>
                    {data.manufacturers.map((manufacturer) => (
                      <option key={manufacturer._id} value={manufacturer._id}>
                        {manufacturer.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Model name
                  <input
                    value={modelForm.name}
                    onChange={(event) => setModelForm({ ...modelForm, name: event.target.value })}
                    required
                  />
                </label>
                <div className="form-actions">
                  <button className="btn" type="submit">
                    Save model
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => {
                      setAddingModel(false);
                      setModelForm({ manufacturerId: "", name: "" });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
            {catalog.length === 0 ? <p className="muted">No manufacturers yet.</p> : null}
            <div className="catalog">
              {catalog.map((manufacturer) => (
                <div className="catalog-row" key={manufacturer._id}>
                  <span className="catalog-maker">{manufacturer.name}</span>
                  {manufacturer.models.length === 0 ? (
                    <span className="muted">No models yet</span>
                  ) : (
                    <div className="model-chips">
                      {manufacturer.models.map((model) => (
                        <span className="model-chip" key={model._id}>
                          {model.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

function Reagents() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const emptyReagentForm = {
    code: "",
    productName: "",
    categoryName: "Haematology",
    packLabel: "",
    gstRate: "5.00",
    rate: "",
    minimumQuantity: 1,
    orderMultiple: 1,
    machineModelId: "",
  };
  const [form, setForm] = useState(emptyReagentForm);
  const [priceForm, setPriceForm] = useState({ customerId: "", packId: "", rate: "" });
  const [customers, setCustomers] = useState([]);
  const [prices, setPrices] = useState([]);
  const [priceEdits, setPriceEdits] = useState({});
  const [addingReagent, setAddingReagent] = useState(false);
  const [addingPrice, setAddingPrice] = useState(false);
  const [editingPriceId, setEditingPriceId] = useState("");

  async function load() {
    const [reagents, customerData, priceData] = await Promise.all([
      api("/admin/reagents"),
      api("/admin/customers"),
      api("/admin/prices"),
    ]);
    setData(reagents);
    setCustomers(customerData.customers);
    setPrices(priceData.prices);
    const edits = {};
    for (const price of priceData.prices) {
      edits[price._id] = price.rate;
    }
    setPriceEdits(edits);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, []);

  async function onSubmit(event) {
    event.preventDefault();
    try {
      await api("/admin/reagents", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          minimumQuantity: Number(form.minimumQuantity),
          orderMultiple: Number(form.orderMultiple),
        }),
      });
      setForm(emptyReagentForm);
      setAddingReagent(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function onPrice(event) {
    event.preventDefault();
    try {
      await api("/admin/prices", { method: "POST", body: JSON.stringify(priceForm) });
      setError("");
      setPriceForm({ customerId: "", packId: "", rate: "" });
      setAddingPrice(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePrice(priceId) {
    setError("");
    try {
      await api(`/admin/prices/${priceId}`, {
        method: "PATCH",
        body: JSON.stringify({ rate: priceEdits[priceId] }),
      });
      setEditingPriceId("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function closePrice(priceId) {
    setError("");
    try {
      await api(`/admin/prices/${priceId}`, {
        method: "PATCH",
        body: JSON.stringify({ close: true }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return <p className="muted">Loading reagents…</p>;

  const reagentRows = data.reagents.map((reagent) => {
    const packs = data.packs
      .filter((pack) => String(pack.reagentId) === String(reagent._id))
      .map((pack) => ({
        ...pack,
        currentRate: currentPackRate(data.rates, pack._id)?.rate ?? "",
      }));
    const modelIds = new Set(
      data.compat.filter((row) => String(row.reagentId) === String(reagent._id)).map((row) => String(row.machineModelId)),
    );
    const models = data.models.filter((model) => modelIds.has(String(model._id))).map((model) => model.name);
    const packIds = new Set(packs.map((pack) => String(pack._id)));
    const contracted = prices.filter((price) => price.active && packIds.has(String(price.packId))).length;
    return { reagent, packs, models, contracted };
  });
  const priceGroups = groupByName(
    [...prices].sort((a, b) => `${a.customerName}${a.productName}`.localeCompare(`${b.customerName}${b.productName}`)),
    "customerName",
  );

  return (
    <>
      <PageHead
        title="Reagents"
        actions={
          addingReagent ? null : (
            <button
              className="btn"
              type="button"
              onClick={() => {
                setAddingReagent(true);
                setAddingPrice(false);
              }}
            >
              Add reagent
            </button>
          )
        }
      />
      {error ? <div className="alert error">{error}</div> : null}
      <div className="stack">
        {addingReagent ? (
          <section className="panel form-sheet wide">
              <h2>Add reagent pack</h2>
              <form className="form-grid" onSubmit={onSubmit}>
                <label className="field">
                  Code
                  <input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required />
                </label>
                <label className="field">
                  Category
                  <input
                    value={form.categoryName}
                    onChange={(event) => setForm({ ...form, categoryName: event.target.value })}
                    required
                  />
                </label>
                <label className="field span-2">
                  Product name
                  <input
                    value={form.productName}
                    onChange={(event) => setForm({ ...form, productName: event.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  Pack size
                  <input
                    value={form.packLabel}
                    onChange={(event) => setForm({ ...form, packLabel: event.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  Default price
                  <input value={form.rate} onChange={(event) => setForm({ ...form, rate: event.target.value })} required />
                </label>
                <label className="field">
                  GST rate
                  <input
                    value={form.gstRate}
                    onChange={(event) => setForm({ ...form, gstRate: event.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  Minimum quantity
                  <input
                    type="number"
                    min="1"
                    value={form.minimumQuantity}
                    onChange={(event) => setForm({ ...form, minimumQuantity: event.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  Order multiple
                  <input
                    type="number"
                    min="1"
                    value={form.orderMultiple}
                    onChange={(event) => setForm({ ...form, orderMultiple: event.target.value })}
                    required
                  />
                </label>
                <label className="field">
                  Compatible model
                  <select
                    value={form.machineModelId}
                    onChange={(event) => setForm({ ...form, machineModelId: event.target.value })}
                    required
                  >
                    <option value="">Select</option>
                    {data.models.map((model) => (
                      <option key={model._id} value={model._id}>
                        {model.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="form-actions">
                  <button className="btn" type="submit">
                    Save reagent
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => {
                      setAddingReagent(false);
                      setForm(emptyReagentForm);
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          ) : null}
          <section className="panel">
            {data.reagents.length === 0 ? <p className="muted">No reagents yet. Add the first pack to the catalogue.</p> : null}
            <table className="dense-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Product</th>
                  <th>Pack</th>
                  <th>Default price</th>
                  <th>Runs on</th>
                  <th>Contracted</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {reagentRows.map(({ reagent, packs, models, contracted }) => (
                  <tr
                    key={reagent._id}
                    className="clickable"
                    onClick={() => navigate(`/admin/reagents/${reagent._id}`)}
                  >
                    <td>{reagent.code}</td>
                    <td>{reagent.productName}</td>
                    <td>{packs.map((pack) => pack.packLabel).join(", ") || "—"}</td>
                    <td className="rate">
                      {packs.length === 0
                        ? "—"
                        : packs.map((pack) => rupees(pack.currentRate)).join(", ")}
                    </td>
                    <td>
                      {models.length === 0 ? (
                        <span className="muted">Not mapped</span>
                      ) : (
                        <>
                          {models.slice(0, 3).join(", ")}
                          {models.length > 3 ? <span className="reagent-meta"> +{models.length - 3}</span> : null}
                        </>
                      )}
                    </td>
                    <td className="rate">{contracted}</td>
                    <td>
                      <span className={reagent.isActive ? "pill" : "pill off"}>
                        {reagent.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        <section className="panel">
          <div className="panel-head">
            <h2>Customer prices</h2>
            {addingPrice ? null : (
              <button
                className="btn secondary"
                type="button"
                onClick={() => {
                  setAddingPrice(true);
                  setAddingReagent(false);
                }}
              >
                Add customer price
              </button>
            )}
          </div>
          {addingPrice ? (
              <form className="form-grid form-sheet" onSubmit={onPrice}>
                <label className="field span-2">
                  Customer
                  <select
                    value={priceForm.customerId}
                    onChange={(event) => setPriceForm({ ...priceForm, customerId: event.target.value })}
                    required
                  >
                    <option value="">Select</option>
                    {customers.map((customer) => (
                      <option key={customer._id} value={customer._id}>
                        {customer.legalName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field span-2">
                  Pack
                  <select
                    value={priceForm.packId}
                    onChange={(event) => setPriceForm({ ...priceForm, packId: event.target.value })}
                    required
                  >
                    <option value="">Select</option>
                    {data.packs.map((pack) => {
                      const reagent = data.reagents.find((row) => String(row._id) === String(pack.reagentId));
                      return (
                        <option key={pack._id} value={pack._id}>
                          {reagent?.productName ?? "Pack"} · {pack.packLabel}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label className="field">
                  Rate
                  <input
                    value={priceForm.rate}
                    onChange={(event) => setPriceForm({ ...priceForm, rate: event.target.value })}
                    required
                  />
                </label>
                <div className="form-actions">
                  <button className="btn" type="submit">
                    Save customer price
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => {
                      setAddingPrice(false);
                      setPriceForm({ customerId: "", packId: "", rate: "" });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
            <div>
              {prices.length === 0 ? <p className="muted">No customer-specific prices yet.</p> : null}
              {prices.length > 0 ? (
                <table className="dense-table">
                  <thead>
                    <tr>
                      <th>Pack</th>
                      <th>Rate</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {priceGroups.map((group) => (
                      <Fragment key={group.name}>
                        <tr className="group-row">
                          <td colSpan={4}>{group.name}</td>
                        </tr>
                        {group.rows.map((price) => (
                          <tr key={price._id}>
                            <td>
                              {price.productName} · {price.packLabel}
                            </td>
                            <td className="rate">
                              {editingPriceId === price._id ? (
                                <input
                                  value={priceEdits[price._id] ?? price.rate}
                                  onChange={(event) => setPriceEdits({ ...priceEdits, [price._id]: event.target.value })}
                                />
                              ) : (
                                rupees(price.rate)
                              )}
                            </td>
                            <td>
                              <span className={price.active ? "pill" : "pill off"}>
                                {price.active ? "Active" : "Closed"}
                              </span>
                            </td>
                            <td>
                              <div className="row-actions">
                                {editingPriceId === price._id ? (
                                  <>
                                    <button className="btn secondary" type="button" onClick={() => savePrice(price._id)}>
                                      Save
                                    </button>
                                    <button
                                      className="btn secondary"
                                      type="button"
                                      onClick={() => {
                                        setEditingPriceId("");
                                        setPriceEdits({ ...priceEdits, [price._id]: price.rate });
                                      }}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    className="btn secondary"
                                    type="button"
                                    onClick={() => setEditingPriceId(price._id)}
                                  >
                                    Edit
                                  </button>
                                )}
                                {price.active ? (
                                  <button className="btn danger" type="button" onClick={() => closePrice(price._id)}>
                                    Close
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
        </section>
      </div>
    </>
  );
}

function ReagentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [profile, setProfile] = useState({
    code: "",
    productName: "",
    categoryName: "",
    hsnCode: "",
  });
  const [packForms, setPackForms] = useState({});
  const [newPack, setNewPack] = useState({
    packLabel: "",
    gstRate: "5.00",
    rate: "",
    minimumQuantity: 1,
    orderMultiple: 1,
  });
  const [mappedModelIds, setMappedModelIds] = useState([]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [editingMappings, setEditingMappings] = useState(false);
  const [editingPackId, setEditingPackId] = useState("");
  const [addingPack, setAddingPack] = useState(false);

  async function load() {
    const next = await api(`/admin/reagents/${id}`);
    setData(next);
    setProfile({
      code: next.reagent.code,
      productName: next.reagent.productName,
      categoryName: next.category?.name ?? "",
      hsnCode: next.reagent.hsnCode ?? "",
    });
    const forms = {};
    for (const pack of next.packs) {
      forms[pack._id] = {
        packLabel: pack.packLabel,
        gstRate: pack.gstRate ?? "",
        rate: pack.currentRate ?? "",
        minimumQuantity: pack.minimumQuantity,
        orderMultiple: pack.orderMultiple,
        isOrderable: pack.isOrderable,
      };
    }
    setPackForms(forms);
    setMappedModelIds(next.compat.map((row) => String(row.machineModelId)));
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [id]);

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    try {
      const next = await api(`/admin/reagents/${id}`, { method: "PATCH", body: JSON.stringify(profile) });
      setData(next);
      setEditingProfile(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function setActive(isActive) {
    setError("");
    try {
      const next = await api(`/admin/reagents/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      });
      setData(next);
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePack(packId) {
    setError("");
    const form = packForms[packId];
    try {
      await api(`/admin/packs/${packId}`, {
        method: "PATCH",
        body: JSON.stringify({
          packLabel: form.packLabel,
          gstRate: form.gstRate,
          minimumQuantity: Number(form.minimumQuantity),
          orderMultiple: Number(form.orderMultiple),
          isOrderable: Boolean(form.isOrderable),
        }),
      });
      const next = await api(`/admin/packs/${packId}/rates`, {
        method: "POST",
        body: JSON.stringify({ rate: form.rate }),
      });
      setData(next);
      setEditingPackId("");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addPack(event) {
    event.preventDefault();
    setError("");
    try {
      const next = await api(`/admin/reagents/${id}/packs`, {
        method: "POST",
        body: JSON.stringify({
          ...newPack,
          minimumQuantity: Number(newPack.minimumQuantity),
          orderMultiple: Number(newPack.orderMultiple),
        }),
      });
      setData(next);
      setNewPack({
        packLabel: "",
        gstRate: "5.00",
        rate: "",
        minimumQuantity: 1,
        orderMultiple: 1,
      });
      setAddingPack(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveMappings(event) {
    event.preventDefault();
    setError("");
    try {
      const next = await api(`/admin/reagents/${id}/compat`, {
        method: "PUT",
        body: JSON.stringify({ machineModelIds: mappedModelIds }),
      });
      setData(next);
      setMappedModelIds(next.compat.map((row) => String(row.machineModelId)));
      setEditingMappings(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function removeReagent() {
    if (!window.confirm("Delete this reagent and its packs? Past orders will keep their snapshots.")) {
      return;
    }
    setError("");
    try {
      await api(`/admin/reagents/${id}`, { method: "DELETE" });
      navigate("/admin/reagents");
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) return error ? <div className="alert error">{error}</div> : <p className="muted">Loading reagent…</p>;

  return (
    <>
      <div className="topbar">
        <div>
          <h1>{data.reagent.productName}</h1>
          <p className="muted">
            {data.reagent.code} ·{" "}
            <span className={data.reagent.isActive ? "pill" : "pill off"}>
              {data.reagent.isActive ? "Active" : "Inactive"}
            </span>
          </p>
        </div>
        <div className="row-actions">
          <button className="btn secondary" type="button" onClick={() => navigate("/admin/reagents")}>
            Back to list
          </button>
          {data.reagent.isActive ? (
            <button className="btn secondary" type="button" onClick={() => setActive(false)}>
              Deactivate
            </button>
          ) : (
            <button className="btn" type="button" onClick={() => setActive(true)}>
              Activate
            </button>
          )}
          <button className="btn danger" type="button" onClick={removeReagent}>
            Delete
          </button>
        </div>
      </div>
      {error ? <div className="alert error">{error}</div> : null}
      <div className="stack">
        <section className="panel">
          <div className="panel-head">
            <h2>Reagent details</h2>
            {editingProfile ? null : (
              <button className="btn secondary" type="button" onClick={() => setEditingProfile(true)}>
                Edit details
              </button>
            )}
          </div>
          {editingProfile ? (
            <form className="form-grid form-sheet wide" onSubmit={saveProfile}>
              <label className="field">
                Code
                <input
                  value={profile.code}
                  onChange={(event) => setProfile({ ...profile, code: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Category
                <input
                  value={profile.categoryName}
                  onChange={(event) => setProfile({ ...profile, categoryName: event.target.value })}
                  required
                />
              </label>
              <label className="field span-2">
                Product name
                <input
                  value={profile.productName}
                  onChange={(event) => setProfile({ ...profile, productName: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                HSN
                <input
                  value={profile.hsnCode}
                  onChange={(event) => setProfile({ ...profile, hsnCode: event.target.value })}
                  required
                />
              </label>
              <div className="form-actions">
                <button className="btn" type="submit">
                  Save details
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setEditingProfile(false);
                    setProfile({
                      code: data.reagent.code,
                      productName: data.reagent.productName,
                      categoryName: data.category?.name ?? "",
                      hsnCode: data.reagent.hsnCode ?? "",
                    });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="facts">
              <Fact label="Code" value={data.reagent.code} />
              <Fact label="Product name" value={data.reagent.productName} />
              <Fact label="Category" value={data.category?.name} />
              <Fact label="HSN" value={data.reagent.hsnCode} />
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Compatible instruments</h2>
            {editingMappings ? null : (
              <button className="btn secondary" type="button" onClick={() => setEditingMappings(true)}>
                Edit mappings
              </button>
            )}
          </div>
          {editingMappings ? (
            <form onSubmit={saveMappings}>
              <div className="compat-grid">
                {data.models.map((model) => {
                  const checked = mappedModelIds.includes(String(model._id));
                  return (
                    <label className="check" key={model._id}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(event) => {
                          const idValue = String(model._id);
                          setMappedModelIds(
                            event.target.checked
                              ? [...mappedModelIds, idValue]
                              : mappedModelIds.filter((row) => row !== idValue),
                          );
                        }}
                      />
                      {model.name}
                    </label>
                  );
                })}
              </div>
              <div className="form-actions">
                <button className="btn" type="submit">
                  Save mappings
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setEditingMappings(false);
                    setMappedModelIds(data.compat.map((row) => String(row.machineModelId)));
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : mappedModelIds.length === 0 ? (
            <p className="muted">No compatible instruments mapped yet.</p>
          ) : (
            <p>
              {data.models
                .filter((model) => mappedModelIds.includes(String(model._id)))
                .map((model) => model.name)
                .join(", ")}
            </p>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Packs</h2>
            {addingPack ? null : (
              <button className="btn secondary" type="button" onClick={() => setAddingPack(true)}>
                Add pack
              </button>
            )}
          </div>
          {data.packs.length === 0 ? <p className="muted">No packs yet.</p> : null}
          <table>
            <thead>
              <tr>
                <th>Pack</th>
                <th>Default price</th>
                <th>GST</th>
                <th>Min / multiple</th>
                <th>Orderable</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.packs.map((pack) => (
                <tr key={pack._id}>
                  <td>{pack.packLabel}</td>
                  <td>{pack.currentRate ? `₹${pack.currentRate}` : "—"}</td>
                  <td>{pack.gstRate ?? "—"}</td>
                  <td>
                    {pack.minimumQuantity} / {pack.orderMultiple}
                  </td>
                  <td>{pack.isOrderable ? "Yes" : "No"}</td>
                  <td>
                    <button
                      className="btn secondary"
                      type="button"
                      onClick={() => {
                        setAddingPack(false);
                        setEditingPackId(pack._id);
                      }}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {data.packs.map((pack) => {
          if (editingPackId !== pack._id) return null;
          const form = packForms[pack._id] ?? {};
          return (
            <section className="panel form-sheet wide" key={pack._id}>
              <h2>Edit pack {pack.packLabel}</h2>
              <div className="form-grid">
                <label className="field">
                  Pack size
                  <input
                    value={form.packLabel ?? ""}
                    onChange={(event) =>
                      setPackForms({ ...packForms, [pack._id]: { ...form, packLabel: event.target.value } })
                    }
                    required
                  />
                </label>
                <label className="field">
                  Default price
                  <input
                    value={form.rate ?? ""}
                    onChange={(event) =>
                      setPackForms({ ...packForms, [pack._id]: { ...form, rate: event.target.value } })
                    }
                    required
                  />
                </label>
                <label className="field">
                  GST rate
                  <input
                    value={form.gstRate ?? ""}
                    onChange={(event) =>
                      setPackForms({ ...packForms, [pack._id]: { ...form, gstRate: event.target.value } })
                    }
                    required
                  />
                </label>
                <label className="field">
                  Minimum quantity
                  <input
                    type="number"
                    min="1"
                    value={form.minimumQuantity ?? 1}
                    onChange={(event) =>
                      setPackForms({ ...packForms, [pack._id]: { ...form, minimumQuantity: event.target.value } })
                    }
                    required
                  />
                </label>
                <label className="field">
                  Order multiple
                  <input
                    type="number"
                    min="1"
                    value={form.orderMultiple ?? 1}
                    onChange={(event) =>
                      setPackForms({ ...packForms, [pack._id]: { ...form, orderMultiple: event.target.value } })
                    }
                    required
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isOrderable)}
                    onChange={(event) =>
                      setPackForms({ ...packForms, [pack._id]: { ...form, isOrderable: event.target.checked } })
                    }
                  />
                  Orderable
                </label>
                <div className="form-actions">
                  <button className="btn" type="button" onClick={() => savePack(pack._id)}>
                    Save pack
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => {
                      setEditingPackId("");
                      setPackForms({
                        ...packForms,
                        [pack._id]: {
                          packLabel: pack.packLabel,
                          gstRate: pack.gstRate ?? "",
                          rate: pack.currentRate ?? "",
                          minimumQuantity: pack.minimumQuantity,
                          orderMultiple: pack.orderMultiple,
                          isOrderable: pack.isOrderable,
                        },
                      });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </section>
          );
        })}

        {addingPack ? (
          <section className="panel form-sheet wide">
            <h2>Add pack</h2>
            <form className="form-grid" onSubmit={addPack}>
              <label className="field">
                Pack size
                <input
                  value={newPack.packLabel}
                  onChange={(event) => setNewPack({ ...newPack, packLabel: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Default price
                <input
                  value={newPack.rate}
                  onChange={(event) => setNewPack({ ...newPack, rate: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                GST rate
                <input
                  value={newPack.gstRate}
                  onChange={(event) => setNewPack({ ...newPack, gstRate: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Minimum quantity
                <input
                  type="number"
                  min="1"
                  value={newPack.minimumQuantity}
                  onChange={(event) => setNewPack({ ...newPack, minimumQuantity: event.target.value })}
                  required
                />
              </label>
              <label className="field">
                Order multiple
                <input
                  type="number"
                  min="1"
                  value={newPack.orderMultiple}
                  onChange={(event) => setNewPack({ ...newPack, orderMultiple: event.target.value })}
                  required
                />
              </label>
              <div className="form-actions">
                <button className="btn" type="submit">
                  Add pack
                </button>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => {
                    setAddingPack(false);
                    setNewPack({
                      packLabel: "",
                      gstRate: "5.00",
                      rate: "",
                      minimumQuantity: 1,
                      orderMultiple: 1,
                    });
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        ) : null}
      </div>
    </>
  );
}

function Orders() {
  const [orders, setOrders] = useState([]);
  const navigate = useNavigate();
  useEffect(() => {
    api("/admin/orders").then((data) => setOrders(data.orders));
  }, []);
  return (
    <>
      <h1>Orders</h1>
      <section className="panel">
        <table>
          <thead>
            <tr>
              <th>Number</th>
              <th>Customer</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id} onClick={() => navigate(`/admin/orders/${order._id}`)} style={{ cursor: "pointer" }}>
                <td>{order.orderNumber}</td>
                <td>{order.customerName}</td>
                <td>
                  <span className="pill">{order.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("Quantity corrected after lab confirmation");
  const [qty, setQty] = useState({});

  async function load() {
    const data = await api(`/admin/orders/${id}`);
    setOrder(data.order);
  }

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [id]);

  async function adjust(lineId) {
    try {
      const data = await api(`/admin/orders/${id}/adjust`, {
        method: "POST",
        body: JSON.stringify({
          lineId,
          newQuantity: Number(qty[lineId]),
          reason,
        }),
      });
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!order) return <p className="muted">Loading order…</p>;

  return (
    <>
      <h1>{order.orderNumber}</h1>
      <p>
        Status <span className="pill">{order.status}</span>
      </p>
      {error ? <div className="alert error">{error}</div> : null}
      <section className="panel">
        {order.lines.map((line) => (
          <article key={line.id} className="product">
            <strong>
              {line.productName} · {line.packLabel}
            </strong>
            <span className="muted">
              Snapshot qty {line.quantity} · Effective qty {line.effectiveQuantity} · Rate ₹{line.unitRate}
            </span>
            <span>
              Taxable ₹{line.taxableValue} · CGST ₹{line.cgstAmount} · SGST ₹{line.sgstAmount} · IGST ₹
              {line.igstAmount} · Total ₹{line.lineTotal}
            </span>
            {line.effectiveTax ? (
              <span className="muted">
                Effective total ₹{line.effectiveTax.lineTotal} after adjustment
              </span>
            ) : null}
            <div className="row-actions">
              <input
                type="number"
                value={qty[line.id] ?? line.effectiveQuantity}
                onChange={(event) => setQty({ ...qty, [line.id]: event.target.value })}
              />
              <button className="btn secondary" type="button" onClick={() => adjust(line.id)}>
                Adjust quantity
              </button>
            </div>
          </article>
        ))}
        <label className="field">
          Adjustment reason
          <input value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </section>
    </>
  );
}

function Outbox() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api("/admin/outbox").then((data) => setRows(data.rows));
  }, []);
  return (
    <>
      <h1>Notification outbox</h1>
      <section className="panel">
        {rows.length === 0 ? <p className="muted">Submitted orders will appear here for email follow-up.</p> : null}
        <table>
          <thead>
            <tr>
              <th>Order</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row._id}>
                <td>{row.orderId}</td>
                <td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
