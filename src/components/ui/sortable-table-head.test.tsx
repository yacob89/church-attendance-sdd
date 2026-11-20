import userEvent from '@testing-library/user-event';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SortableTableHead } from './sortable-table-head';

function renderInTable(ui: React.ReactNode) {
  return render(
    <table>
      <thead>
        <tr>{ui}</tr>
      </thead>
    </table>,
  );
}

describe('SortableTableHead', () => {
  it('renders ascending sort state with aria-sort="ascending"', () => {
    renderInTable(
      <SortableTableHead direction="asc" onToggle={vi.fn()}>
        Name
      </SortableTableHead>,
    );

    const th = screen.getByRole('columnheader', { name: 'Name' });
    expect(th).toHaveAttribute('aria-sort', 'ascending');

    const button = screen.getByRole('button', { name: 'Name' });
    expect(button).toBeInTheDocument();
  });

  it('renders descending sort state with aria-sort="descending"', () => {
    renderInTable(
      <SortableTableHead direction="desc" onToggle={vi.fn()}>
        Date
      </SortableTableHead>,
    );

    const th = screen.getByRole('columnheader', { name: 'Date' });
    expect(th).toHaveAttribute('aria-sort', 'descending');
  });

  it('fires onToggle when clicked', async () => {
    const user = userEvent.setup();
    const handleToggle = vi.fn();

    renderInTable(
      <SortableTableHead direction="asc" onToggle={handleToggle}>
        Name
      </SortableTableHead>,
    );

    const button = screen.getByRole('button', { name: 'Name' });
    await user.click(button);

    expect(handleToggle).toHaveBeenCalledTimes(1);
  });

  it('supports keyboard navigation via Enter and Space', async () => {
    const user = userEvent.setup();
    const handleToggle = vi.fn();

    renderInTable(
      <SortableTableHead direction="asc" onToggle={handleToggle}>
        Name
      </SortableTableHead>,
    );

    const button = screen.getByRole('button', { name: 'Name' });
    button.focus();
    expect(button).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(handleToggle).toHaveBeenCalledTimes(1);

    await user.keyboard(' ');
    expect(handleToggle).toHaveBeenCalledTimes(2);
  });
});
