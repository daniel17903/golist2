import { memo, useCallback, useId, type ChangeEvent } from "react";
import { useI18n } from "../i18n";

export type SegmentOption = { value: string; labelKey: string };

type SegmentChoiceProps = {
  // Field label above the segments; also the accessible name of the radio group.
  label: string;
  value: string;
  // Module-scope constant (translation keys, so the segments follow the language by themselves).
  options: ReadonlyArray<SegmentOption>;
  onChange: (value: string) => void;
  className?: string;
};

// Segment choice of the Brise sheets (docs/design/brise/brise-reference.md section 4): equal-width segments in a
// dark track, the active one in --active with bold aqua text. Native radios (visually hidden) keep the browser's
// radio-group keyboard handling: Tab enters the group, the arrow keys move the selection.
const SegmentChoice = memo(function SegmentChoice({ label, value, options, onChange, className }: SegmentChoiceProps) {
  const { t } = useI18n();
  const groupId = useId();
  const labelId = `${groupId}-label`;

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onChange(event.target.value);
    },
    [onChange],
  );

  return (
    <div className={className ? `modal__field ${className}` : "modal__field"}>
      <span className="segment-choice__label" id={labelId}>
        {label}
      </span>
      <div className="segment-choice" role="radiogroup" aria-labelledby={labelId}>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={groupId} value={option.value} checked={option.value === value} onChange={handleChange} />
            {t(option.labelKey)}
          </label>
        ))}
      </div>
    </div>
  );
});

export default SegmentChoice;
