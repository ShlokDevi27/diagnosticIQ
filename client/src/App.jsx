import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect, useState } from "react";

import { api } from "./api.js";
import AdminApp from "./pages/AdminApp.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import PlatformApp from "./pages/PlatformApp.jsx";
import PortalApp from "./pages/PortalApp.jsx";

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    api("/auth/session")
      .then((data) => setSession(data.session))
      .catch(() => setSession(null));
  }, []);

  if (session === undefined) {
    return <p className="muted" style={{ padding: "2rem" }}>Loading DiagnosticIQ…</p>;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={session ? <Navigate to={session.home} replace /> : <LoginPage onLogin={setSession} />}
      />
      <Route
        path="/admin/*"
        element={
          session?.role === "admin" ? (
            <AdminApp session={session} onLogout={() => setSession(null)} />
          ) : (
            <Navigate to={session?.home ?? "/login"} replace />
          )
        }
      />
      <Route
        path="/portal/*"
        element={
          session?.role === "customer" ? (
            <PortalApp session={session} onLogout={() => setSession(null)} />
          ) : (
            <Navigate to={session?.home ?? "/login"} replace />
          )
        }
      />
      <Route
        path="/platform/*"
        element={
          session?.kind === "platform" ? (
            <PlatformApp session={session} onLogout={() => setSession(null)} />
          ) : (
            <Navigate to={session?.home ?? "/login"} replace />
          )
        }
      />
      <Route path="*" element={<Navigate to={session?.home ?? "/login"} replace />} />
    </Routes>
  );
}
