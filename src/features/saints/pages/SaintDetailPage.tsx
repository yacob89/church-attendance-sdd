import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { TagBadge } from '@/features/tags/components/TagBadge';
import { useTags } from '@/features/tags/hooks/useTags';
import { Can } from '@/shared/auth/Can';
import { DeleteSaintDialog } from '../components/DeleteSaintDialog';
import { SaintFormDialog } from '../components/SaintFormDialog';
import { saintFullName, saintGenderLabel } from '../domain/saint';
import {
  useArchiveSaint,
  useRestoreSaint,
  useSaint,
} from '../hooks/useSaints';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[140px_1fr]">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

export function SaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: saint, isLoading, isError, error } = useSaint(id);
  const { data: tags = [] } = useTags();
  const archiveSaint = useArchiveSaint();
  const restoreSaint = useRestoreSaint();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isError || !saint) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Saint not found
        </h1>
        <p className="text-muted-foreground">
          {isError && error instanceof Error
            ? error.message
            : 'This saint may have been deleted.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/saints">Back to saints</Link>
        </Button>
      </section>
    );
  }

  const name = saintFullName(saint);

  function toggleActive() {
    if (!saint) {
      return;
    }

    const mutation = saint.isActive ? archiveSaint : restoreSaint;
    const verb = saint.isActive ? 'archived' : 'restored';

    mutation.mutate(saint.id, {
      onSuccess: () => toast.success(`Saint ${verb}.`),
      onError: (mutationError) =>
        toast.error(
          mutationError instanceof Error
            ? mutationError.message
            : 'Could not update the saint.',
        ),
    });
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/saints"
            className="text-sm text-muted-foreground hover:underline"
          >
            ← Saints
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
            <Badge variant={saint.isActive ? 'secondary' : 'outline'}>
              {saint.isActive ? 'Active' : 'Archived'}
            </Badge>
          </div>
        </div>

        <Can>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            <Button variant="outline" onClick={toggleActive}>
              {saint.isActive ? 'Archive' : 'Restore'}
            </Button>
            <Button
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
            >
              Delete
            </Button>
          </div>
        </Can>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Basic information</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            <DetailRow label="Gender" value={saintGenderLabel(saint.gender)} />
            <DetailRow label="Email" value={saint.email ?? '—'} />
            <DetailRow
              label="Username"
              value={saint.username ? `@${saint.username}` : '—'}
            />
            <DetailRow label="Phone" value={saint.phone ?? '—'} />
            <div className="grid gap-1 sm:grid-cols-[140px_1fr]">
              <dt className="text-sm text-muted-foreground">Tags</dt>
              <dd className="flex flex-wrap gap-1">
                {saint.tags.length > 0 ? (
                  saint.tags.map((tag) => <TagBadge key={tag.id} tag={tag} />)
                ) : (
                  <span className="text-sm text-muted-foreground">None</span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <SaintFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        saint={saint}
        tags={tags}
      />

      <DeleteSaintDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        saint={saint}
      />
    </section>
  );
}
