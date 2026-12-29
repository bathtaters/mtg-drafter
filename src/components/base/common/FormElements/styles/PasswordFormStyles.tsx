import type { HTMLProps, ReactNode } from "react";

export const FormWrapper = ({
  full,
  ...props
}: HTMLProps<HTMLFormElement> & { full?: boolean }) => (
  <form
    className={`w-full h-full flex flex-col ${full ? "items-center p-2" : ""}`}
    {...props}
  />
);

export const LabelStyle = ({
  full,
  ...props
}: HTMLProps<HTMLLabelElement> & { full?: boolean }) => (
  <label
    className={`flex items-center py-2 px-1 select-none text-sm ${full ? "justify-center text-lg" : "justify-between"}`}
    {...props}
  />
);

export const BoxBtnWrapper = ({
  full,
  children,
}: {
  full?: boolean;
  children?: ReactNode;
}) => (
  <div
    className={
      full
        ? "w-full max-w-sm flex flex-col gap-1 items-center"
        : "join w-full mb-2"
    }
  >
    {children}
  </div>
);

export const PasswordStyle = ({
  className = "",
  ...props
}: HTMLProps<HTMLInputElement>) => (
  <input
    type="password"
    className={`join-item grow input input-secondary ${className}`}
    {...props}
  />
);

export const ButtonStyle = ({
  className = "",
  ...props
}: HTMLProps<HTMLButtonElement>) => (
  <button
    className={`join-item btn btn-secondary ${className}`}
    {...(props as any)}
  />
);

export const MessageStyle = (props: HTMLProps<HTMLDivElement>) =>
  props.children ? (
    <div className="badge badge-error m-1" {...props} />
  ) : (
    <div />
  );

export const Spacer = () => <div className="h-5" />;
