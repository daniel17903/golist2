import { memo, useCallback } from "react";
import Modal from "./Modal";
import SegmentChoice, { type SegmentOption } from "./SegmentChoice";
import { supportedLocales, type Locale } from "../i18n/config";
import { useI18n } from "../i18n";

type SettingsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  // Unset when the app runs without a backend (no AI assistant connections).
  onOpenAiConnectors?: () => void;
};

// German, English, Spanish: the order of the reference.
const languageOrder: readonly Locale[] = ["de", "en", "es"];
const languageOptions: SegmentOption[] = languageOrder.map((entry) => ({ value: entry, labelKey: `language.${entry}` }));

const toLocale = (value: string): Locale | undefined => supportedLocales.find((locale) => locale === value);

const SettingsModal = memo(function SettingsModal({ isOpen, onClose, onOpenAiConnectors }: SettingsModalProps) {
  const { locale, t, setLanguagePreference } = useI18n();
  const handleLanguageChange = useCallback(
    (value: string) => {
      const nextLocale = toLocale(value);
      if (nextLocale) {
        setLanguagePreference(nextLocale);
      }
    },
    [setLanguagePreference],
  );

  if (!isOpen) {return null;}

  return (
    <Modal
      title={t("settings.title")}
      onClose={onClose}
      closeLabel={t("common.close")}
      actions={
        onOpenAiConnectors ? (
          <button type="button" onClick={onOpenAiConnectors}>
            {t("aiConnectors.manage")}
          </button>
        ) : undefined
      }
    >
      <SegmentChoice
        className="settings-section"
        label={t("settings.language")}
        value={locale}
        options={languageOptions}
        onChange={handleLanguageChange}
      />
      {onOpenAiConnectors ? (
        <div className="settings-section">
          <h3>{t("aiConnectors.title")}</h3>
          <p>{t("aiConnectors.settingsHint")}</p>
        </div>
      ) : null}
    </Modal>
  );
});

export default SettingsModal;
