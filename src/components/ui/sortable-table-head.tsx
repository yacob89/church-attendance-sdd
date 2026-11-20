import * as React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { cn } from 'cn';
import { TableHead } from './table';
import {
  type SortDirection,
  toggleSortDirection,
} from '@/shared/lib/sort';

export type { SortDirection };
export { toggleSortDirection };

export interface SortableTableHeadProps
  extends Omit<React.ComponentProps<typeof TableHead>, 'children'> {
  direction: SortDirection;
  onToggle: () => void;
  children: React.ReactNode;
  buttonClassName?: string;
}

export function SortableTableHead({
  direction,
  onToggle,
  children,
  className,
  buttonClassName,
  ...props
}: SortableTableHeadProps) {
  const Icon = direction === 'asc' ? ArrowUp : ArrowDown;

  return (
    <TableHead
      data-slot="sortable-table-head"
      aria-sort={direction === 'asc' ? 'ascending' : 'descending'}
      className={cn('p-0', className)}
      {...props}
    >
      <button
        type="button"
        onClick={onToggle}
        className={cn(
          'inline-flex h-10 w-full items-center gap-1.5 px-2 text-left font-medium text-foreground transition-colors hover:text-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 select-none cursor-pointer',
          buttonClassName,
        )}
      >
        <span>{children}</span>
        <Icon className="size-4 shrink-0" aria-hidden="true" />
      </button>
    </TableHead>
  );
}
