import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SaintRecord } from '@/features/saints/domain/saint';
import type { TagRecord } from '@/features/tags/domain/tag';
import { QuickAddVisitorDialog } from './QuickAddVisitorDialog';

const existingSaints: SaintRecord[] = [
  {
    id: 'saint-1',
    firstName: 'Katherine',
    lastName: 'Johnson',
    gender: 'FEMALE',
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
];

const tags: TagRecord[] = [
  { id: 'tag-visitor', name: 'Visitor', nameKey: 'visitor', color: '#2563eb' },
];

describe('QuickAddVisitorDialog', () => {
  afterEach(() => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('creates a visitor with gender and optional tags and marks them present', async () => {
    const user = userEvent.setup();
    const created: SaintRecord = {
      id: 'saint-new',
      firstName: 'Ruth',
      lastName: 'Bell',
      gender: 'FEMALE',
      username: null,
      email: null,
      phone: null,
      isActive: true,
      tags: [tags[0]!],
    };
    const createSaint = vi.fn().mockResolvedValue(created);
    const onCreatedAndMarkPresent = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <QuickAddVisitorDialog
        open
        onOpenChange={onOpenChange}
        activeSaints={existingSaints}
        tags={tags}
        createSaint={createSaint}
        onCreatedAndMarkPresent={onCreatedAndMarkPresent}
        onSelectExistingSaint={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText('First name'), 'Ruth');
    await user.type(screen.getByLabelText('Last name'), 'Bell');
    await user.click(screen.getByLabelText('Sister'));
    await user.click(screen.getByRole('button', { name: 'Visitor' }));
    await user.click(
      screen.getByRole('button', { name: 'Add & mark present' }),
    );

    await waitFor(() => {
      expect(createSaint).toHaveBeenCalledWith({
        firstName: 'Ruth',
        lastName: 'Bell',
        gender: 'FEMALE',
        tagIds: ['tag-visitor'],
      });
    });

    expect(onCreatedAndMarkPresent).toHaveBeenCalledWith(created);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows similar existing saints before creating and lets the operator select one', async () => {
    const user = userEvent.setup();
    const onSelectExistingSaint = vi.fn();
    const onOpenChange = vi.fn();

    render(
      <QuickAddVisitorDialog
        open
        onOpenChange={onOpenChange}
        activeSaints={existingSaints}
        tags={tags}
        createSaint={vi.fn()}
        onCreatedAndMarkPresent={vi.fn()}
        onSelectExistingSaint={onSelectExistingSaint}
      />,
    );

    await user.type(screen.getByLabelText('First name'), 'Katerine');

    const similarBox = await screen.findByTestId('visitor-similar-saints');
    expect(similarBox).toHaveTextContent('Katherine Johnson');

    await user.click(
      screen.getByRole('button', { name: /Katherine Johnson/i }),
    );
    expect(onSelectExistingSaint).toHaveBeenCalledWith(existingSaints[0]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('reports an error and creates nothing when offline', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });
    const createSaint = vi.fn();
    const onCreatedAndMarkPresent = vi.fn();

    render(
      <QuickAddVisitorDialog
        open
        onOpenChange={vi.fn()}
        activeSaints={existingSaints}
        tags={tags}
        createSaint={createSaint}
        onCreatedAndMarkPresent={onCreatedAndMarkPresent}
        onSelectExistingSaint={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText('First name'), 'Offline');
    await user.type(screen.getByLabelText('Last name'), 'Guest');
    await user.click(screen.getByLabelText('Brother'));
    await user.click(
      screen.getByRole('button', { name: 'Add & mark present' }),
    );

    expect(await screen.findByTestId('visitor-error')).toHaveTextContent(
      /offline/i,
    );
    expect(createSaint).not.toHaveBeenCalled();
    expect(onCreatedAndMarkPresent).not.toHaveBeenCalled();
  });
});
