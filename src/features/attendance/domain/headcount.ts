import { RepositoryError } from '@/shared/data/errors';

export type HeadcountRecord = {
  meetingId: string;
  brothers: number;
  sisters: number;
  total: number;
  confirmedByName: string;
  confirmedAt: string;
};

export type HeadcountDraft = {
  brothers: string;
  sisters: string;
};

export type ParsedHeadcountField =
  | { ok: true; value: number }
  | { ok: false; error: string };

export type HeadcountDraftValidation = {
  valid: boolean;
  brothers: number | null;
  sisters: number | null;
  total: number | null;
  brothersError: string | null;
  sistersError: string | null;
};

const WHOLE_NUMBER_PATTERN = /^\d+$/;

export function parseHeadcountInput(raw: string): ParsedHeadcountField {
  const trimmed = raw.trim();

  if (trimmed.length === 0) {
    return { ok: false, error: 'Enter a whole number of 0 or more.' };
  }

  if (trimmed.startsWith('-')) {
    return { ok: false, error: 'Must be 0 or more.' };
  }

  if (/[.,]/.test(trimmed)) {
    return { ok: false, error: 'Enter a whole number without decimals.' };
  }

  if (!WHOLE_NUMBER_PATTERN.test(trimmed)) {
    return { ok: false, error: 'Enter a whole number using digits only.' };
  }

  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value < 0) {
    return { ok: false, error: 'Enter a valid whole number.' };
  }

  return { ok: true, value };
}

export function validateHeadcountDraft(
  draft: HeadcountDraft,
): HeadcountDraftValidation {
  const brothersResult = parseHeadcountInput(draft.brothers);
  const sistersResult = parseHeadcountInput(draft.sisters);

  const brothers = brothersResult.ok ? brothersResult.value : null;
  const sisters = sistersResult.ok ? sistersResult.value : null;

  return {
    valid: brothers !== null && sisters !== null,
    brothers,
    sisters,
    total: brothers !== null && sisters !== null ? brothers + sisters : null,
    brothersError: brothersResult.ok ? null : brothersResult.error,
    sistersError: sistersResult.ok ? null : sistersResult.error,
  };
}

function assertNonNegativeWholeNumber(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RepositoryError(
      `${fieldLabel} must be a non-negative whole number.`,
    );
  }

  if (value < 0) {
    throw new RepositoryError(`${fieldLabel} must be 0 or more.`);
  }

  if (!Number.isInteger(value)) {
    throw new RepositoryError(
      `${fieldLabel} must be a whole number without decimals.`,
    );
  }

  return value;
}

export function validateHeadcountNumbers(input: {
  brothers: unknown;
  sisters: unknown;
}): { brothers: number; sisters: number } {
  const brothers = assertNonNegativeWholeNumber(input.brothers, 'Brothers');
  const sisters = assertNonNegativeWholeNumber(input.sisters, 'Sisters');
  return { brothers, sisters };
}

export function headcountMatchesConfirmed(
  draft: HeadcountDraft,
  confirmed: HeadcountRecord | null,
): boolean {
  if (!confirmed) {
    return false;
  }

  const validation = validateHeadcountDraft(draft);
  if (!validation.valid) {
    return false;
  }

  return (
    validation.brothers === confirmed.brothers &&
    validation.sisters === confirmed.sisters
  );
}
