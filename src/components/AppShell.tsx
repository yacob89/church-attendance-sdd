import { cn } from '@/lib/utils';
import type { AuthUser } from 'aws-amplify/auth';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Button } from '@/components/ui/button';

type AppShellProps = {
  user?: AuthUser;
  onSignOut: () => void;
  children: ReactNode;
};

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/saints', label: 'Saints' },
  { to: '/tags', label: 'Tags' },
  { to: '/meeting-types', label: 'Meeting Types' },
  { to: '/meetings', label: 'Meetings' },
  { to: '/reports', label: 'Reports' },
  { to: '/settings', label: 'Settings' },
];

export function AppShell({ user, onSignOut, children }: AppShellProps) {
  const email = user?.signInDetails?.loginId ?? user?.username;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3">
          <Link to="/dashboard" className="text-base font-semibold tracking-tight">
            Church Attendance
          </Link>

          <nav className="flex flex-wrap items-center gap-1" aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-secondary text-secondary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span
              className="hidden text-sm text-muted-foreground sm:inline"
              data-testid="current-user"
            >
              {email}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onSignOut}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
