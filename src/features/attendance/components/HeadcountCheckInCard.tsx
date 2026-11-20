import { format, parseISO } from 'date-fns';
import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatMeetingDate,
  type MeetingRecord,
} from '@/features/meetings/domain/meeting';
import {
  headcountMatchesConfirmed,
  validateHeadcountDraft,
} from '../domain/headcount';
import { useLiveHeadcount } from '../hooks/useLiveHeadcount';

function formatConfirmedTimestamp(iso: string): string {
  try {
    return format(parseISO(iso), 'PPp');
  } catch {
    return iso;
  }
}

export type HeadcountCheckInCardProps = {
  meeting: MeetingRecord;
};

export function HeadcountCheckInCard({ meeting }: HeadcountCheckInCardProps) {
  const live = useLiveHeadcount(meeting.id);
  const [touched, setTouched] = useState({ brothers: false, sisters: false });

  const draftValues = {
    brothers: live.brothersInput,
    sisters: live.sistersInput,
  };
  const validation = validateHeadcountDraft(draftValues);
  const matchesConfirmed = headcountMatchesConfirmed(
    draftValues,
    live.confirmed,
  );

  const showBrothersError =
    Boolean(validation.brothersError) &&
    (touched.brothers || live.brothersInput.trim().length > 0);
  const showSistersError =
    Boolean(validation.sistersError) &&
    (touched.sisters || live.sistersInput.trim().length > 0);

  const canConfirm =
    !live.isConfirming && validation.valid && !matchesConfirmed;
  const dateLabel = formatMeetingDate(meeting.date);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched({ brothers: true, sisters: true });

    if (!validation.valid || matchesConfirmed) {
      return;
    }

    try {
      await live.confirm();
      setTouched({ brothers: false, sisters: false });
      toast.success('Headcount confirmed.');
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Could not confirm headcount.',
      );
    }
  }

  return (
    <section
      data-testid="headcount-checkin-view"
      className="mx-auto max-w-xl space-y-6"
    >
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link to={`/meetings/${meeting.id}`} className="hover:underline">
            ← Meeting
          </Link>
          <span aria-hidden="true">/</span>
          <Badge variant="outline">Headcount</Badge>
        </div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          Check in · {meeting.meetingTypeName ?? 'Meeting'} ({dateLabel})
        </h1>
      </header>

      {live.loadError && !live.hasLoadedOnce && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <span>Could not load headcount: {live.loadError}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void live.refetch()}
          >
            Retry
          </Button>
        </div>
      )}

      {live.isLoading && !live.hasLoadedOnce ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Headcount entry</CardTitle>
                  <CardDescription>
                    Enter whole numbers for brothers and sisters, then confirm
                    to save.
                  </CardDescription>
                </div>
                {live.hasUnconfirmedDraft ? (
                  <Badge
                    data-testid="headcount-draft-status"
                    variant="outline"
                    className="gap-1 border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100"
                  >
                    <Clock aria-hidden="true" className="size-3.5" />
                    Not yet confirmed
                  </Badge>
                ) : matchesConfirmed ? (
                  <Badge
                    data-testid="headcount-draft-status"
                    variant="secondary"
                    className="gap-1"
                  >
                    <CheckCircle2 aria-hidden="true" className="size-3.5" />
                    Up to date
                  </Badge>
                ) : (
                  <Badge
                    data-testid="headcount-draft-status"
                    variant="outline"
                    className="gap-1"
                  >
                    Not yet confirmed
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(event) => void handleSubmit(event)}
                noValidate
                className="space-y-5"
              >
                <FieldGroup>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field data-invalid={showBrothersError}>
                      <FieldLabel htmlFor="headcount-brothers">
                        Brothers
                      </FieldLabel>
                      <Input
                        id="headcount-brothers"
                        name="brothers"
                        data-testid="headcount-brothers-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        enterKeyHint="next"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="0"
                        value={live.brothersInput}
                        onChange={(event) =>
                          live.setField('brothers', event.target.value)
                        }
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, brothers: true }))
                        }
                        aria-invalid={showBrothersError}
                        aria-describedby={
                          showBrothersError
                            ? 'headcount-brothers-error'
                            : undefined
                        }
                        className="min-h-12 text-base"
                      />
                      {showBrothersError && validation.brothersError && (
                        <FieldError id="headcount-brothers-error">
                          {validation.brothersError}
                        </FieldError>
                      )}
                    </Field>

                    <Field data-invalid={showSistersError}>
                      <FieldLabel htmlFor="headcount-sisters">
                        Sisters
                      </FieldLabel>
                      <Input
                        id="headcount-sisters"
                        name="sisters"
                        data-testid="headcount-sisters-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        enterKeyHint="done"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="0"
                        value={live.sistersInput}
                        onChange={(event) =>
                          live.setField('sisters', event.target.value)
                        }
                        onBlur={() =>
                          setTouched((prev) => ({ ...prev, sisters: true }))
                        }
                        aria-invalid={showSistersError}
                        aria-describedby={
                          showSistersError
                            ? 'headcount-sisters-error'
                            : undefined
                        }
                        className="min-h-12 text-base"
                      />
                      {showSistersError && validation.sistersError && (
                        <FieldError id="headcount-sisters-error">
                          {validation.sistersError}
                        </FieldError>
                      )}
                    </Field>
                  </div>
                </FieldGroup>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted/50 px-4 py-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Entry total</p>
                    <p
                      data-testid="headcount-entry-total"
                      className="text-2xl font-semibold tabular-nums"
                    >
                      {validation.total !== null ? validation.total : '—'}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <Button
                      type="submit"
                      data-testid="confirm-headcount"
                      disabled={!canConfirm}
                      className="min-h-12 px-6"
                    >
                      {live.isConfirming ? 'Confirming…' : 'Confirm'}
                    </Button>
                    {matchesConfirmed && (
                      <p
                        data-testid="headcount-nothing-to-confirm"
                        className="text-xs text-muted-foreground"
                      >
                        Nothing to confirm — numbers match the confirmed
                        headcount.
                      </p>
                    )}
                  </div>
                </div>

                {live.confirmError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    <AlertTriangle
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                    <span>{live.confirmError}</span>
                  </div>
                )}
              </form>
            </CardContent>
          </Card>

          <Card data-testid="headcount-confirmed-section" aria-live="polite">
            <CardHeader>
              <CardTitle>Confirmed headcount</CardTitle>
            </CardHeader>
            <CardContent>
              {live.confirmed ? (
                <div className="space-y-4">
                  <dl className="grid grid-cols-3 gap-3 text-sm">
                    <div className="rounded-md border p-3">
                      <dt className="text-muted-foreground">Brothers</dt>
                      <dd
                        data-testid="confirmed-brothers"
                        className="mt-1 text-2xl font-semibold tabular-nums"
                      >
                        {live.confirmed.brothers}
                      </dd>
                    </div>
                    <div className="rounded-md border p-3">
                      <dt className="text-muted-foreground">Sisters</dt>
                      <dd
                        data-testid="confirmed-sisters"
                        className="mt-1 text-2xl font-semibold tabular-nums"
                      >
                        {live.confirmed.sisters}
                      </dd>
                    </div>
                    <div className="rounded-md border p-3">
                      <dt className="text-muted-foreground">Total</dt>
                      <dd
                        data-testid="confirmed-total"
                        className="mt-1 text-2xl font-semibold tabular-nums"
                      >
                        {live.confirmed.total}
                      </dd>
                    </div>
                  </dl>
                  <p
                    data-testid="headcount-attribution"
                    className="text-xs text-muted-foreground"
                  >
                    Confirmed by{' '}
                    <span className="font-medium text-foreground">
                      {live.confirmed.confirmedByName}
                    </span>{' '}
                    on {formatConfirmedTimestamp(live.confirmed.confirmedAt)}
                  </p>
                </div>
              ) : (
                <p
                  data-testid="headcount-unconfirmed-state"
                  className="text-sm text-muted-foreground"
                >
                  Not yet confirmed. Enter the numbers above and select Confirm
                  to record attendance.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
