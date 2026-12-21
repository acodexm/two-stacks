"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  BookOpen,
  Check,
  Copy,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { tableURL } from "./use-table";

export function IconButton({
  label,
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      className={"icon-button " + className}
      title={label}
      aria-label={label}
      {...props}
    >
      {children}
    </button>
  );
}

export function Controls({
  muted,
  toggleSound,
  rules,
  children,
}: {
  muted: boolean;
  toggleSound: () => void;
  rules?: () => void;
  children?: ReactNode;
}) {
  const [full, setFull] = useState(false);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    function refresh() {
      setFull(!!document.fullscreenElement);
    }
    setSupported(!!document.fullscreenEnabled);
    refresh();
    document.addEventListener("fullscreenchange", refresh);
    return () => document.removeEventListener("fullscreenchange", refresh);
  }, []);
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setSupported(false);
    }
  }
  return (
    <div className="utility">
      {children}
      {rules && (
        <IconButton label="How to play" onClick={rules}>
          <BookOpen />
        </IconButton>
      )}
      <IconButton
        label={muted ? "Turn sound on" : "Mute sound"}
        onClick={toggleSound}
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </IconButton>
      {supported && (
        <IconButton
          className="fullscreen"
          label={full ? "Exit fullscreen" : "Enter fullscreen"}
          onClick={toggleFull}
        >
          {full ? <Minimize /> : <Maximize />}
        </IconButton>
      )}
    </div>
  );
}

export function Sheet({
  title,
  children,
  onClose,
  className = "",
}: {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const node = dialog.current!;
    if (!node.open) node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      className={"sheet " + className}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose?.();
      }}
    >
      <div className="sheet-content">
        <header className="sheet-heading">
          <h2 id={id}>{title}</h2>
          {onClose && (
            <IconButton className="close" label="Close" onClick={onClose}>
              <X />
            </IconButton>
          )}
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Invite({ code }: { code: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const input = useRef<HTMLInputElement>(null);
  const url = tableURL(code);
  useEffect(() => {
    if (status === "manual") {
      input.current?.focus();
      input.current?.select();
    }
    if (status === "copied") {
      const id = setTimeout(() => setStatus("idle"), 2400);
      return () => clearTimeout(id);
    }
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      const field = document.createElement("textarea");
      field.value = url;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      let success = false;
      try {
        success = document.execCommand("copy");
      } catch {
        /* Show an editable link instead. */
      }
      field.remove();
      setStatus(success ? "copied" : "manual");
    }
  }
  return (
    <div className="invite">
      <div className="invite-line">
        <div>
          <span>Room code</span>
          <strong data-testid="room-code">{code}</strong>
        </div>
        <button
          className="small-button"
          type="button"
          onClick={copy}
          aria-live="polite"
        >
          {status === "copied" ? (
            <>
              <Check />
              Link copied
            </>
          ) : (
            <>
              <Copy />
              Copy link
            </>
          )}
        </button>
      </div>
      {status === "manual" && (
        <label>
          Share this link
          <input
            readOnly
            aria-label="Invite link"
            ref={input}
            value={url}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
    </div>
  );
}

export function Message({
  error,
  clear,
}: {
  error: string;
  clear?: () => void;
}) {
  if (!error) return null;
  return (
    <div role="alert" className="error">
      {error}
      {clear && (
        <IconButton label="Dismiss" onClick={clear}>
          <X />
        </IconButton>
      )}
    </div>
  );
}
