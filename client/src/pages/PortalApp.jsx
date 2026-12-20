import { Menu } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";

import { api } from "../api.js";
import AccountPage from "../account/AccountPage.jsx";
import CartPage from "../cart/CartPage.jsx";
import CataloguePage from "../catalogue/CataloguePage.jsx";
import OrderDetailPage from "../orders/OrderDetailPage.jsx";
import OrdersPage from "../orders/OrdersPage.jsx";
import HomePage from "../portal/HomePage.jsx";
import MachinesPage from "../portal/MachinesPage.jsx";
import PortalSidebar from "../portal/PortalSidebar.jsx";
import "../portal.css";

const RAIL_STORAGE_KEY = "portal-rail-collapsed";

export default function PortalApp({ session, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [labName, setLabName] = useState("");
  const [labCode, setLabCode] = useState("");
  const [cartCount, setCartCount] = useState(0);
  const [railCollapsed, setRailCollapsed] = useState(() => localStorage.getItem(RAIL_STORAGE_KEY) === "1");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [isNarrow, setIsNarrow] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 860px)").matches,
  );
  const menuToggleRef = useRef(null);

  async function refreshCart() {
    try {
      const cart = await api("/portal/cart");
      setCartCount(cart.lines.length);
    } catch {
      setCartCount(0);
    }
  }

  useEffect(() => {
    api("/portal/home")
      .then((data) => {
        setLabName(data.customer?.legalName ?? "");
        setLabCode(data.customer?.code ?? "");
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshCart();
  }, [location.pathname]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 860px)");
    function syncNarrow() {
      setIsNarrow(media.matches);
      if (!media.matches) {
        setDrawerOpen(false);
      }
    }
    syncNarrow();
    media.addEventListener("change", syncNarrow);
    return () => media.removeEventListener("change", syncNarrow);
  }, []);

  useEffect(() => {
    if (!drawerOpen) {
      return undefined;
    }
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen && !confirmSignOut) {
      return undefined;
    }
    function onKey(event) {
      if (event.key !== "Escape") {
        return;
      }
      if (confirmSignOut) {
        setConfirmSignOut(false);
        return;
      }
      setDrawerOpen(false);
      menuToggleRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, confirmSignOut]);

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    onLogout();
  }

  function toggleRail() {
    setRailCollapsed((current) => {
      const next = !current;
      localStorage.setItem(RAIL_STORAGE_KEY, next ? "1" : "0");
      return next;
    });
  }

  return (
    <div
      className={`portal-shell${railCollapsed ? " is-rail-collapsed" : ""}${drawerOpen ? " is-drawer-open" : ""}`}
    >
      {drawerOpen ? (
        <button
          className="portal-rail-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={() => {
            setDrawerOpen(false);
            menuToggleRef.current?.focus();
          }}
        />
      ) : null}

      <PortalSidebar
        labName={labName}
        labCode={labCode}
        username={session.username}
        cartCount={cartCount}
        collapsed={railCollapsed}
        drawerOpen={drawerOpen}
        inertWhenClosed={isNarrow && !drawerOpen}
        onToggleCollapsed={toggleRail}
        onCloseDrawer={() => {
          setDrawerOpen(false);
          menuToggleRef.current?.focus();
        }}
        onNavigate={() => setDrawerOpen(false)}
        onSignOutRequest={() => setConfirmSignOut(true)}
      />

      <div className="portal-stage">
        <header className="portal-top">
          <button
            ref={menuToggleRef}
            className="portal-menu-toggle"
            type="button"
            aria-expanded={drawerOpen}
            aria-controls="portal-sidebar"
            aria-label={drawerOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <Menu aria-hidden="true" />
          </button>
          <div className="portal-top-brand">
            <p className="portal-product">DiagnosticIQ</p>
            <strong>{labName || session.username}</strong>
          </div>
          <div className="portal-mast-actions">
            <button className="portal-cart-link" type="button" onClick={() => navigate("/portal/cart")}>
              Cart{cartCount > 0 ? ` ${cartCount}` : ""}
            </button>
          </div>
        </header>
        <main
          className={`portal-main${location.pathname === "/portal/products" ? " portal-main-catalogue" : ""}${
            location.pathname === "/portal" ? " portal-main-home" : ""
          }${location.pathname === "/portal/machines" ? " portal-main-machines" : ""}${
            location.pathname === "/portal/cart" ? " portal-main-cart" : ""
          }${location.pathname.startsWith("/portal/orders") ? " portal-main-orders" : ""}${
            location.pathname === "/portal/account" ? " portal-main-account" : ""
          }`}
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/machines" element={<MachinesPage />} />
            <Route
              path="/products"
              element={<CataloguePage onCartChange={refreshCart} />}
            />
            <Route path="/cart" element={<CartPage onCartChange={refreshCart} />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route path="/account" element={<AccountPage onLabNameChange={setLabName} />} />
          </Routes>
        </main>
      </div>

      {confirmSignOut ? (
        <div className="portal-dialog-backdrop" onClick={() => setConfirmSignOut(false)}>
          <div
            className="portal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="portal-signout-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="portal-signout-title">Sign out?</h2>
            <p>You will need to sign in again to open this laboratory portal.</p>
            <div className="portal-dialog-actions">
              <button className="btn secondary" type="button" onClick={() => setConfirmSignOut(false)}>
                Cancel
              </button>
              <button className="btn" type="button" onClick={logout}>
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
