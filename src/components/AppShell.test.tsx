import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  readOutbox,
  setOutboxIntent,
} from '@/features/attendance/sync/outbox';
import { AppShell } from './AppShell';

describe('AppShell sign-out guard', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('signs out immediately when there are no unsaved attendance changes', async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();

    render(
      <MemoryRouter>
        <AppShell onSignOut={onSignOut}>
          <div>Content</div>
        </AppShell>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('warns on sign-out when unsaved changes exist and preserves the outbox', async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();

    setOutboxIntent('meeting-1', 'saint-1', 'present', { now: 1_000 });
    setOutboxIntent('meeting-1', 'saint-2', 'present', { now: 2_000 });

    render(
      <MemoryRouter>
        <AppShell onSignOut={onSignOut}>
          <div>Content</div>
        </AppShell>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Unsaved attendance changes');
    expect(dialog).toHaveTextContent('2 unsaved attendance changes');
    expect(onSignOut).not.toHaveBeenCalled();

    // Cancel keeps user signed in and keeps outbox
    await user.click(screen.getByRole('button', { name: 'Stay signed in' }));
    expect(onSignOut).not.toHaveBeenCalled();
    expect(Object.keys(readOutbox('meeting-1'))).toHaveLength(2);

    // Confirming signs out AND preserves the outbox
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.click(screen.getByRole('button', { name: 'Sign out anyway' }));

    expect(onSignOut).toHaveBeenCalledTimes(1);
    expect(Object.keys(readOutbox('meeting-1'))).toHaveLength(2);
  });
});
