import { useEffect, useMemo, useState } from "react";

import { api } from "../api.js";
import { emptyAddress, validateAccountForm } from "./validate.js";

function AccountIcon({ name }) {
  switch (name) {
    case "lab":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4.5 20.5h15" />
          <path d="M6.5 20.5V8.2L12 4.5l5.5 3.7v12.3" />
          <path d="M10 20.5v-5h4v5" />
        </svg>
      );
    case "tax":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="3.5" width="14" height="17" rx="1.6" />
          <path d="M8.5 8h7M8.5 12h7M8.5 16h4.5" />
        </svg>
      );
    case "contact":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="8.2" r="3.1" />
          <path d="M5.5 19.2c.8-3.1 3.3-4.8 6.5-4.8s5.7 1.7 6.5 4.8" />
        </svg>
      );
    case "address":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20.5s6.2-5.4 6.2-10A6.2 6.2 0 0 0 5.8 10.5c0 4.6 6.2 10 6.2 10Z" />
          <circle cx="12" cy="10.4" r="2.1" />
        </svg>
      );
    default: {
      throw new Error(`Unhandled account icon: ${name}`);
    }
  }
}

function formatAddress(address) {
  if (!address) {
    return "Not recorded";
  }
  return `${address.addressLine}, ${address.city}, ${address.state} ${address.pincode}`;
}

function Fact({ label, value, hint }) {
  return (
    <div className="account-fact">
      <dt>{label}</dt>
      <dd>{value || "Not recorded"}</dd>
      {hint ? <p>{hint}</p> : null}
    </div>
  );
}

function AddressFields({ title, value, error, onChange }) {
  return (
    <fieldset className="account-address-fields">
      <legend>{title}</legend>
      <label>
        Address
        <input
          value={value.addressLine}
          onChange={(event) => onChange({ ...value, addressLine: event.target.value })}
        />
      </label>
      <div className="account-address-grid">
        <label>
          City
          <input value={value.city} onChange={(event) => onChange({ ...value, city: event.target.value })} />
        </label>
        <label>
          State
          <input value={value.state} onChange={(event) => onChange({ ...value, state: event.target.value })} />
        </label>
        <label>
          Pincode
          <input
            value={value.pincode}
            inputMode="numeric"
            onChange={(event) => onChange({ ...value, pincode: event.target.value })}
          />
        </label>
      </div>
      {error ? <p className="account-field-error">{error}</p> : null}
    </fieldset>
  );
}

function formFromAccount(data) {
  return {
    email: data.user.email ?? "",
    mobile: data.user.mobile ?? "",
    billing: data.billing ? { ...data.billing } : emptyAddress(),
    shipping: data.shipping ? { ...data.shipping } : emptyAddress(),
  };
}

export default function AccountPage({ onLabNameChange }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api("/portal/account")
      .then((next) => {
        setData(next);
        setForm(formFromAccount(next));
      })
      .catch((err) => setError(err.message));
  }, []);

  const statusLabel = useMemo(() => {
    if (!data) {
      return "";
    }
    return data.customer.isActive && data.user.isActive ? "Active" : "Inactive";
  }, [data]);

  if (error) {
    return <div className="alert error">{error}</div>;
  }
  if (!data || !form) {
    return <p className="portal-status">Loading account…</p>;
  }

  function startEdit() {
    setForm(formFromAccount(data));
    setFieldErrors({});
    setSaveError("");
    setSaved("");
    setEditing(true);
  }

  function cancelEdit() {
    setForm(formFromAccount(data));
    setFieldErrors({});
    setSaveError("");
    setEditing(false);
  }

  async function saveProfile(event) {
    event.preventDefault();
    const nextErrors = validateAccountForm(form);
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const next = await api("/portal/account", {
        method: "PATCH",
        body: JSON.stringify({
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          billing: {
            addressLine: form.billing.addressLine.trim(),
            city: form.billing.city.trim(),
            state: form.billing.state.trim(),
            pincode: form.billing.pincode.trim(),
          },
          shipping: {
            addressLine: form.shipping.addressLine.trim(),
            city: form.shipping.city.trim(),
            state: form.shipping.state.trim(),
            pincode: form.shipping.pincode.trim(),
          },
        }),
      });
      setData(next);
      setForm(formFromAccount(next));
      setEditing(false);
      setSaved("Account details updated.");
      onLabNameChange?.(next.customer.legalName);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="account-page">
      <header className="account-header">
        <div>
          <h2>Account Settings</h2>
          <p>Laboratory profile, GST details, login contact and delivery addresses used for ordering.</p>
        </div>
        <div className="account-header-actions">
          <span className={`account-status ${statusLabel === "Active" ? "is-active" : "is-inactive"}`}>
            {statusLabel}
          </span>
          {editing ? null : (
            <button className="btn" type="button" onClick={startEdit}>
              Edit Profile
            </button>
          )}
        </div>
      </header>

      {saved ? <div className="alert ok">{saved}</div> : null}
      {saveError ? <div className="alert error">{saveError}</div> : null}

      {editing ? (
        <form className="account-edit" onSubmit={saveProfile}>
          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="lab" />
              <h3>Laboratory Information</h3>
            </div>
            <dl className="account-facts">
              <Fact label="Name" value={data.customer.legalName} />
              <Fact label="Lab code" value={data.customer.code} hint="Lab code is managed by the distributor." />
              <Fact label="Lab type" value={data.customer.customerType} />
            </dl>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="tax" />
              <h3>Tax Information</h3>
            </div>
            <dl className="account-facts">
              <Fact
                label="GSTIN"
                value={data.customer.gstin}
                hint={
                  data.customer.gstin && !data.customer.gstinValid
                    ? "This GSTIN does not match the standard 15-character format. Ask the distributor to correct it."
                    : "GSTIN is managed by the distributor."
                }
              />
            </dl>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="contact" />
              <h3>Contact Information</h3>
            </div>
            <dl className="account-facts">
              <Fact label="Username" value={data.user.username} hint="Username cannot be changed here." />
            </dl>
            <div className="account-edit-grid">
              <label>
                Email
                <input
                  type="text"
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
                {fieldErrors.email ? <span className="account-field-error">{fieldErrors.email}</span> : null}
              </label>
              <label>
                Mobile
                <input
                  value={form.mobile}
                  inputMode="numeric"
                  onChange={(event) => setForm({ ...form, mobile: event.target.value })}
                />
                {fieldErrors.mobile ? <span className="account-field-error">{fieldErrors.mobile}</span> : null}
              </label>
            </div>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="address" />
              <h3>Address Information</h3>
            </div>
            <p className="account-note">Shipping address is used for delivery and GST on new orders.</p>
            <AddressFields
              title="Billing address"
              value={form.billing}
              error={fieldErrors.billing}
              onChange={(billing) => setForm({ ...form, billing })}
            />
            <AddressFields
              title="Shipping address"
              value={form.shipping}
              error={fieldErrors.shipping}
              onChange={(shipping) => setForm({ ...form, shipping })}
            />
          </section>

          <div className="account-edit-actions">
            <button className="btn" type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button className="btn secondary" type="button" onClick={cancelEdit} disabled={saving}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="account-grid">
          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="lab" />
              <h3>Laboratory Information</h3>
            </div>
            <dl className="account-facts">
              <Fact label="Name" value={data.customer.legalName} />
              <Fact label="Lab code" value={data.customer.code} />
              <Fact label="Lab type" value={data.customer.customerType} />
            </dl>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="tax" />
              <h3>Tax Information</h3>
            </div>
            <dl className="account-facts">
              <Fact
                label="GSTIN"
                value={data.customer.gstin}
                hint={
                  data.customer.gstin && !data.customer.gstinValid
                    ? "This GSTIN does not match the standard 15-character format."
                    : null
                }
              />
              <Fact label="Billing details" value={formatAddress(data.billing)} />
            </dl>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="contact" />
              <h3>Contact Information</h3>
            </div>
            <dl className="account-facts">
              <Fact label="Username" value={data.user.username} />
              <Fact label="Email" value={data.user.email} />
              <Fact label="Mobile" value={data.user.mobile} />
            </dl>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <AccountIcon name="address" />
              <h3>Address Information</h3>
            </div>
            <dl className="account-facts">
              <Fact label="Billing address" value={formatAddress(data.billing)} />
              <Fact label="Shipping address" value={formatAddress(data.shipping)} />
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}
