import type { RecurrenceRule } from "./recurrence";

type Translate = (key: string, values?: Record<string, string | number>) => string;

/** Recurrence interval in words ("Every week", "Every 2 weeks"); the keys are `todo.repeat.<unit>.<one|many>`. */
export const describeRecurrence = (rule: RecurrenceRule, t: Translate): string =>
  rule.every === 1
    ? t(`todo.repeat.${rule.unit}.one`)
    : t(`todo.repeat.${rule.unit}.many`, { count: rule.every });
