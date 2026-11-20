import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Can } from '@/shared/auth/Can';
import { TagBadge } from '../components/TagBadge';
import { DeleteTagDialog } from '../components/DeleteTagDialog';
import { TagFormDialog } from '../components/TagFormDialog';
import { sortTags, type TagRecord } from '../domain/tag';
import { useTags } from '../hooks/useTags';

export function TagsPage() {
  const { data: tags, isLoading, isError, error, refetch } = useTags();
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TagRecord | null>(null);
  const [deleting, setDeleting] = useState<TagRecord | null>(null);

  const visibleTags = sortTags(tags ?? [], sortDirection);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(tag: TagRecord) {
    setEditing(tag);
    setDialogOpen(true);
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Tags</h1>
          <p className="max-w-prose text-muted-foreground">
            Reusable labels such as full timer, elder, or youth. A saint can
            carry any number of tags.
          </p>
        </div>
        <Can>
          <Button data-testid="create-tag" onClick={openCreate}>
            New tag
          </Button>
        </Can>
      </header>

      {isError ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
            <p className="text-sm text-destructive">
              {error instanceof Error
                ? error.message
                : 'Could not load the tags.'}
            </p>
            <Button variant="outline" onClick={() => void refetch()}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-2" aria-label="Loading tags">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : visibleTags.length > 0 ? (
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
                  Tag
                </SortableTableHead>
                <TableHead>Color</TableHead>
                <Can>
                  <TableHead className="text-right">Actions</TableHead>
                </Can>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleTags.map((tag) => (
                <TableRow key={tag.id} data-testid={`tag-row-${tag.name}`}>
                  <TableCell>
                    <TagBadge tag={tag} />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {tag.color ?? '—'}
                  </TableCell>
                  <Can>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Edit ${tag.name}`}
                          onClick={() => openEdit(tag)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          aria-label={`Delete ${tag.name}`}
                          onClick={() => setDeleting(tag)}
                        >
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </Can>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              No tags yet. Create one to start labeling saints.
            </p>
            <Can>
              <Button variant="outline" onClick={openCreate}>
                Create the first tag
              </Button>
            </Can>
          </CardContent>
        </Card>
      )}

      <TagFormDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) {
            setEditing(null);
          }
        }}
        tag={editing}
      />

      <DeleteTagDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        tag={deleting}
      />
    </section>
  );
}
