import {
  ClipboardList,
  House,
  LayoutGrid,
  LogOut,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  ShoppingCart,
  User,
  X,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";

export const PORTAL_NAV = [
  { to: "/portal", label: "Home", icon: House, end: true },
  { to: "/portal/machines", label: "Machines", icon: Monitor },
  { to: "/portal/products", label: "Catalogue", icon: LayoutGrid },
  { to: "/portal/cart", label: "Cart", icon: ShoppingCart },
  { to: "/portal/orders", label: "Orders", icon: ClipboardList },
  { to: "/portal/account", label: "Account", icon: User },
];

export default function PortalSidebar({
  labName,
  labCode,
  username,
  cartCount,
  collapsed,
  drawerOpen,
  inertWhenClosed,
  onToggleCollapsed,
  onCloseDrawer,
  onNavigate,
  onSignOutRequest,
}) {
  const identity = [username, labCode].filter(Boolean).join(" · ");
  const iconOnly = collapsed && !drawerOpen;
  const closeRef = useRef(null);

  useEffect(() => {
    if (drawerOpen) {
      closeRef.current?.focus();
    }
  }, [drawerOpen]);

  return (
    <aside
      className="portal-rail"
      id="portal-sidebar"
      aria-label="Laboratory navigation"
      inert={inertWhenClosed ? true : undefined}
      aria-hidden={inertWhenClosed ? true : undefined}
    >
      <div className="portal-rail-brand">
        <div className="portal-rail-brand-row">
          <div className="portal-rail-mark" aria-hidden="true">
            DIQ
          </div>
          {iconOnly ? null : (
            <div className="portal-rail-brand-copy">
              <p className="portal-product">DiagnosticIQ</p>
              <p className="portal-rail-brand-kicker">Customer portal</p>
            </div>
          )}
          {drawerOpen ? (
            <button
              ref={closeRef}
              className="portal-rail-toggle"
              type="button"
              aria-label="Close navigation"
              onClick={onCloseDrawer}
            >
              <X aria-hidden="true" />
            </button>
          ) : (
            <button
              className="portal-rail-toggle"
              type="button"
              aria-expanded={!collapsed}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={onToggleCollapsed}
            >
              {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
            </button>
          )}
        </div>
        {iconOnly ? null : (
          <div className="portal-rail-lab">
            <h1>{labName || username}</h1>
            {identity ? <p className="portal-user">{identity}</p> : null}
          </div>
        )}
      </div>

      <nav className="portal-index">
        {PORTAL_NAV.map((item) => {
          const Icon = item.icon;
          const showBadge = item.to === "/portal/cart" && cartCount > 0;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={iconOnly ? item.label : undefined}
              aria-label={iconOnly ? item.label : undefined}
              data-tooltip={iconOnly ? item.label : undefined}
              onClick={onNavigate}
            >
              <Icon aria-hidden="true" />
              {iconOnly ? null : <span>{item.label}</span>}
              {showBadge ? <span className="portal-rail-badge">{cartCount}</span> : null}
            </NavLink>
          );
        })}
      </nav>

      <button
        className="portal-rail-signout"
        type="button"
        onClick={onSignOutRequest}
        title={iconOnly ? "Sign out" : undefined}
        aria-label={iconOnly ? "Sign out" : undefined}
        data-tooltip={iconOnly ? "Sign out" : undefined}
      >
        <LogOut aria-hidden="true" />
        {iconOnly ? null : <span>Sign out</span>}
      </button>
    </aside>
  );
}
