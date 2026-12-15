import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { HealthStatus } from "./HealthStatus";

const LINKS = [
  { to: "/patients", label: "Patients" },
  { to: "/imaging", label: "Imaging studies" },
  { to: "/logs", label: "Integration log" },
  { to: "/hl7", label: "Send HL7" },
];

export function Layout() {
  const location = useLocation();
  const activePage = LINKS.find((link) =>
    location.pathname.startsWith(link.to),
  );

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link
          className="brand"
          to="/patients"
          aria-label="Healthcare Integration Platform home"
        >
          <span className="brand-mark" aria-hidden="true">
            H
          </span>
          <span className="brand-name">
            Healthcare
            <br />
            Integration Platform
          </span>
        </Link>
        <p className="nav-label">WORKSPACE</p>
        <nav className="nav" aria-label="Main navigation">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/patients"}>
              <span
                className={`nav-mark nav-mark-${link.to.slice(1)}`}
                aria-hidden="true"
              />
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <span className="environment-dot" aria-hidden="true" />
          <div>
            <strong>Local environment</strong>
            <span>Development workspace</span>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <p className="breadcrumb">
            Platform <span>/</span> {activePage?.label ?? "Page not found"}
          </p>
          <HealthStatus />
        </header>
        <main className="main" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
