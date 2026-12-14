import { NavLink, Outlet } from "react-router-dom";
import { HealthStatus } from "./HealthStatus";

const LINKS = [
  { to: "/patients", label: "Patients" },
  { to: "/imaging", label: "Imaging studies" },
  { to: "/logs", label: "Integration log" },
  { to: "/hl7", label: "Send HL7" },
];

export function Layout() {
  return (
    <>
      <header className="header">
        <strong>Healthcare Integration Platform</strong>
        <nav className="nav">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to}>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <HealthStatus />
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  );
}
