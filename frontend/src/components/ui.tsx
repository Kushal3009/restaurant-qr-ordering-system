import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  AlertCircle,
  Check,
  ChefHat,
  Eye,
  EyeOff,
  LoaderCircle,
  Utensils,
  X,
} from "lucide-react";
import type { Staff } from "../api";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand">
      <span className="brand-icon">
        <Utensils size={23} strokeWidth={1.6} />
      </span>
      {!compact && (
        <div>
          restaurant<span>THE STAFF WORKSPACE</span>
        </div>
      )}
    </div>
  );
}
export function ErrorBox({ message }: { message: string }) {
  return message ? (
    <div className="notice error" role="alert">
      <AlertCircle size={19} />
      <span>{message}</span>
    </div>
  ) : null;
}
export function Success({ children }: { children: ReactNode }) {
  return (
    <div className="notice success" role="status">
      <Check size={19} />
      <span>{children}</span>
    </div>
  );
}
export function Loading({
  label = "Getting things ready…",
}: {
  label?: string;
}) {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" size={24} />
      {label}
    </div>
  );
}
export function PasswordField({
  label = "Password",
  name = "password",
  isNew = false,
}: {
  label?: string;
  name?: string;
  isNew?: boolean;
}) {
  const [show, setShow] = useState(false);
  const id = useId();
  return (
    <label className="field" htmlFor={id}>
      <span id={`${id}-label`}>{label}</span>
      <div className="password-input">
        <input
          id={id}
          name={name}
          required
          type={show ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          minLength={isNew ? 12 : 1}
          maxLength={128}
          aria-labelledby={`${id}-label`}
          aria-describedby={isNew ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          className="icon-button"
          aria-label={
            show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`
          }
          aria-pressed={show}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {isNew && (
        <small id={`${id}-hint`}>
          Use 12–128 characters. A short sentence is easy to remember.
        </small>
      )}
    </label>
  );
}
const statusNames = {
  ACTIVE: "Active",
  INVITED: "Setup pending",
  DISABLED: "Disabled",
};
export function Status({ status }: { status: Staff["status"] }) {
  return (
    <span className={`status ${status.toLowerCase()}`}>
      <i />
      {statusNames[status]}
    </span>
  );
}
export const roleName = (code: string) =>
  ({ ADMIN: "Admin", MANAGER: "Manager", KITCHEN: "Kitchen" })[code] || code;
export function Avatar({
  name,
  small = false,
}: {
  name: string;
  small?: boolean;
}) {
  return (
    <span className={`avatar ${small ? "small" : ""}`} aria-hidden="true">
      {name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <ChefHat size={30} />
      </span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}
export function Modal({
  title,
  children,
  onClose,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const id = useId();
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const dialog = ref.current!;
    dialog.showModal();
    const cancel = (event: Event) => {
      event.preventDefault();
      close.current();
    };
    dialog.addEventListener("cancel", cancel);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.removeEventListener("cancel", cancel);
      dialog.close();
      document.body.style.overflow = previous;
      before?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={drawer ? "dialog drawer" : "dialog"}
      aria-labelledby={id}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-header">
          <div>
            <span className="eyebrow">YOUR RESTAURANT TEAM</span>
            <h2 id={id}>{title}</h2>
          </div>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
