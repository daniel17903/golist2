import { memo } from "react";
import Modal from "./Modal";
import type { InstallMode } from "../domain/installOffer";
import { useI18n } from "../i18n";

type InstallModalProps = {
  mode: InstallMode;
  onInstall: () => void;
  onClose: () => void;
};

const InstallModal = memo(function InstallModal({ mode, onInstall, onClose }: InstallModalProps) {
  const { t } = useI18n();

  return (
    <Modal
      title={t("install.title")}
      onClose={onClose}
      bodyClassName="install-offer"
      closeLabel={t("common.close")}
      actionsClassName="modal__actions--stacked"
      actions={
        mode === "prompt" ? (
          <>
            <button type="button" className="primary-button" onClick={onInstall}>
              {t("install.install")}
            </button>
            <button type="button" className="text-button" onClick={onClose}>
              {t("install.later")}
            </button>
          </>
        ) : (
          <button type="button" className="primary-button" onClick={onClose}>
            {t("install.gotIt")}
          </button>
        )
      }
    >
      <div className="install-offer__intro">
        <img src="/web-app-manifest-192x192.png" alt="" width={64} height={64} />
        <p>{t("install.body")}</p>
      </div>
      {mode === "prompt" ? null : (
        <ol className="modal__steps">
          <li>{t(mode === "ios" ? "install.iosStepShare" : "install.firefoxStepMenu")}</li>
          <li>{t(mode === "ios" ? "install.iosStepAdd" : "install.firefoxStepAdd")}</li>
        </ol>
      )}
      {mode === "ios" ? <p className="install-offer__note">{t("install.iosNote")}</p> : null}
    </Modal>
  );
});

export default InstallModal;
