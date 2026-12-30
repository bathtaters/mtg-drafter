import type { ErrorAlert, ConfirmAlert, ToastAlert } from "./alerts.d";
import {
  ErrorModalWrapper,
  ToastContainer,
  ToastStyle,
  alertButton,
} from "./AlertStyles";
import {
  errorDefaults,
  confirmDefaults,
  toastDefaults,
} from "./alert.constants";

export function ErrorModal({
  alert,
  closeModal,
}: {
  alert: ErrorAlert;
  closeModal: (id?: string) => void;
}) {
  const fullAlert = { ...errorDefaults, ...alert };

  return (
    <ErrorModalWrapper
      alert={fullAlert as Required<ErrorAlert>}
      closeModal={() => closeModal(fullAlert.id)}
    >
      <p>{fullAlert.message}</p>
    </ErrorModalWrapper>
  );
}

export function ConfirmModal({
  alert,
  closeModal,
}: {
  alert: ConfirmAlert;
  closeModal: (id?: string) => void;
}) {
  const { confirmLabel, onConfirm, ...fullAlert } = {
    ...confirmDefaults,
    ...alert,
  };
  const close = () => closeModal(fullAlert.id);

  return (
    <ErrorModalWrapper
      alert={
        { ...fullAlert, button: "None", bgdClick: true } as Required<ErrorAlert>
      }
      closeModal={close}
      buttons={[
        alertButton("Cancel", "base", close),
        alertButton(confirmLabel, fullAlert.theme, () => {
          close();
          onConfirm();
        }),
      ]}
    >
      <p>{fullAlert.message}</p>
    </ErrorModalWrapper>
  );
}

export function ToastDisplay({
  list,
  closeAlert,
}: {
  list: ToastAlert[];
  closeAlert: (id?: string) => void;
}) {
  return (
    <ToastContainer>
      {list.map((alert) => (
        <ToastMessage key={alert.id} alert={alert} closeAlert={closeAlert} />
      ))}
    </ToastContainer>
  );
}

function ToastMessage({
  alert,
  closeAlert,
}: {
  alert: ToastAlert;
  closeAlert: (id?: string) => void;
}) {
  const { id, message, theme, disableClick } = {
    ...toastDefaults,
    ...alert,
  };

  return (
    <ToastStyle
      theme={theme}
      onClick={disableClick ? undefined : () => closeAlert(id)}
    >
      {message}
    </ToastStyle>
  );
}
