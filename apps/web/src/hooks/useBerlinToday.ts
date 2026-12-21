import { useEffect, useState } from "react";
import { addCalendarDays, berlinDateOf, berlinMidnight, berlinStartOfDay } from "@golist/shared/domain/berlin-time";

/**
 * Epoch millis of Berlin midnight of the current day. It changes (and re-renders
 * the caller) once when the Berlin day rolls over, also after the app was in the
 * background, so "today"/"overdue" groups never go stale on a long-open PWA.
 */
export const useBerlinToday = (): number => {
  const [today, setToday] = useState(() => berlinStartOfDay(Date.now()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      const now = Date.now();
      const nextMidnight = berlinMidnight(addCalendarDays(berlinDateOf(now), 1));
      // A little after midnight; never a busy loop if the clock is frozen.
      timer = setTimeout(update, Math.max(nextMidnight - now, 1000) + 500);
    };
    const update = () => {
      clearTimeout(timer);
      setToday(berlinStartOfDay(Date.now()));
      arm();
    };
    const onVisibilityChange = () => {
      if (!document.hidden) {
        update();
      }
    };
    arm();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return today;
};
