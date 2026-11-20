import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  SortableTableHead,
  type SortDirection,
  toggleSortDirection,
} from '@/components/ui/sortable-table-head';
import { TagBadge } from '@/features/tags/components/TagBadge';
import { useTags } from '@/features/tags/hooks/useTags';
import { Can } from '@/shared/auth/Can';
import { DeleteSaintDialog } from '../components/DeleteSaintDialog';
import { SaintFormDialog } from '../components/SaintFormDialog';
import {
  filterSaints,
  saintFullName,
  saintGenderLabel,
  sortSaints,
  type SaintGenderFilter,
  type SaintRecord,
} from '../domain/saint';
import {
  useArchiveSaint,
  useRestoreSaint,
  useSaints,
} from '../hooks/useSaints';

const GENDER_FILTER_OPTIONS: ReadonlyArray<{
  value: SaintGenderFilter;
  label: string;
}> = [
  { value: 'ALL', label: 'All' },
  { value: 'MALE', label: 'Brothers' },
  { value: 'FEMALE', label: 'Sisters' },
  { value: 'UNSPECIFIED', label: 'Not specified' },
];

export function SaintsPage() {
  const { data: saints, isLoading, isError, error, refetch } = useSaints();
  const { data: tags = [] } = useTags();
  const archiveSaint = useArchiveSaint();
  const restoreSaint = useRestoreSaint();

  const [query, setQuery] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedGender, setSelectedGender] = useState<SaintGenderFilter>('ALL');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SaintRecord | null>(null);
  const [deleting, setDeleting] = useState<SaintRecord | null>(null);

  const filteredSaints = filterSaints(saints ?? [], {
    query,
    tagIds: selectedTagIds,
    gender: selectedGender,
  });
  const visibleSaints = sortSaints(filteredSaints, sortDirection);
  const hasFilters =
    query.trim().length > 0 ||
    selectedTagIds.length > 0 ||
    selectedGender !== 'ALL';

  function toggleTagFilter(tagId: string) {
    setSelectedTagIds((current) =>
      current.includes(tagId)
        ? current.filter((id) => id !== tagId)
        : [...current, tagId],
    );
  }

  function clearFilters() {
    setQuery('');
    setSelectedTagIds([]);
    setSelectedGender('ALL');
  }

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(saint: SaintRecord) {
    setEditing(saint);
    setDialogOpen(true);
  }

  function toggleActive(saint: SaintRecord) {
    const mutation = saint.isActive ? archiveSaint : restoreSaint;
    const verb = saint.isActive ? 'archived' : 'restored';

    mutation.mutate(saint.id, {
      onSuccess: () => toast.success(`Saint ${verb}.`),
      onError: (mutationError) =>
        toast.error(
          mutationError instanceof Error
            ? mutationError.message
            : `Could not update the saint.`,
        ),
    });
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Saints</h1>
          <p className="max-w-prose text-muted-foreground">
            The congregation directory. Archived saints stay in attendance
            history but are no longer selectable for new meetings.
          </p>
        </div>
        <Can>
          <Button data-testid="create-saint" onClick={openCreate}>
            New saint
          </Button>
        </Can>
      </header>

      <search aria-label="Filter saints" className="space-y-3">
        <Input
          data-testid="saint-search"
          type="search"
          aria-label="Search saints"
          placeholder="Search by name, username, or email"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="sm:max-w-sm"
        />

        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter by gender"
        >
          <span className="text-sm text-muted-foreground">Gender:</span>
          {GENDER_FILTER_OPTIONS.map((option) => {
            const selected = selectedGender === option.value;

            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={selected ? 'secondary' : 'outline'}
                aria-pressed={selected}
                onClick={() => setSelectedGender(option.value)}
              >
                {option.label}
              </Button>
            );
          })}
          {hasFilters && tags.length === 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Filter by tag:</span>
            {tags.map((tag) => {
              const selected = selectedTagIds.includes(tag.id);

              return (
                <Button
                  key={tag.id}
                  type="button"
                  size="sm"
                  variant={selected ? 'secondary' : 'outline'}
                  aria-pressed={selected}
                  onClick={() => toggleTagFilter(tag.id)}
                >
                  {tag.name}
                </Button>
              );
            })}
            {hasFilters && (
              <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </search>

      {isError ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
            <p className="text-sm text-destructive">
              {error instanceof Error
                ? error.message
                : 'Could not load the saints.'}
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2" aria-label="Loading saints">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : visibleSaints.length > 0 ? (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  direction={sortDirection}
                  onToggle={() =>
                    setSortDirection((current) => toggleSortDirection(current))
                  }
                >
                  Name
                </SortableTableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Tags</TableHead>
                <TableHead>Status</TableHead>
                <Can>
                  <TableHead className="text-right">Actions</TableHead>
                </Can>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleSaints.map((saint) => {
                const name = saintFullName(saint);

                return (
                  <TableRow
                    key={saint.id}
                    data-testid={`saint-row-${name}`}
                  >
                    <TableCell>
                      <Link
                        to={`/saints/${saint.id}`}
                        className="font-medium hover:underline"
                      >
                        {name}
                      </Link>
                    </TableCell>
                    <TableCell
                      className={
                        saint.gender === null
                          ? 'text-sm text-muted-foreground'
                          : 'text-sm'
                      }
                    >
                      {saintGenderLabel(saint.gender)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      <div>{saint.email ?? '—'}</div>
                      {saint.username && (
                        <div className="text-xs">@{saint.username}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {saint.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {saint.tags.map((tag) => (
                            <TagBadge key={tag.id} tag={tag} />
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={saint.isActive ? 'secondary' : 'outline'}>
                        {saint.isActive ? 'Active' : 'Archived'}
                      </Badge>
                    </TableCell>
                    <Can>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${name}`}
                            onClick={() => openEdit(saint)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`${saint.isActive ? 'Archive' : 'Restore'} ${name}`}
                            onClick={() => toggleActive(saint)}
                          >
                            {saint.isActive ? 'Archive' : 'Restore'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive"
                            aria-label={`Delete ${name}`}
                            onClick={() => setDeleting(saint)}
                          >
                            Delete
                          </Button>
                        </div>
                      </TableCell>
                    </Can>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              {hasFilters
                ? 'No saints match the current filters.'
                : 'No saints yet. Add the first member to the directory.'}
            </p>
            {hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Can>
                <Button variant="outline" onClick={openCreate}>
                  Create the first saint
                </Button>
              </Can>
            )}
          </CardContent>
        </Card>
      )}

      <SaintFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
          }
        }}
        saint={editing}
        tags={tags}
      />

      <DeleteSaintDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        saint={deleting}
      />
    </section>
  );
}
