import type { AuthUser } from 'aws-amplify/auth';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';

type AppShellProps = {
  user?: AuthUser;
  onSignOut: () => void;
  children: ReactNode;
};

export function AppShell({ user, onSignOut, children }: AppShellProps) {
  const email = user?.signInDetails?.loginId ?? user?.username;

  return (
    <div className="app-shell">
      <header className="app-header">
        <strong className="app-brand">Church Attendance</strong>

        <nav className="app-nav" aria-label="Main">
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/settings">Settings</NavLink>
        </nav>

        <span className="app-user" data-testid="current-user">
          {email}
        </span>
        <button type="button" className="sign-out" onClick={onSignOut}>
          Sign out
        </button>
      </header>

      <main className="app-main">{children}</main>
    </div>
  );
}
