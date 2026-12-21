"use client";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import {
  BookOpen,
  Check,
  Copy,
  Maximize,
  Minimize,
  Share2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { tableURL } from "./use-table";
import { gameName, type GameRules } from "@/game/protocol";
import { localizeError } from "@/i18n/errors";
import { useLanguage } from "./language";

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

function watchFullscreen(change: () => void) {
  document.addEventListener("fullscreenchange", change);
  return () => document.removeEventListener("fullscreenchange", change);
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
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);
  const full = useSyncExternalStore(
    watchFullscreen,
    () => (document.fullscreenEnabled ? !!document.fullscreenElement : null),
    () => null,
  );
  async function toggleFull() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="utility">
      {children}
      {rules && (
        <IconButton label={t.guide} onClick={rules}>
          <BookOpen />
        </IconButton>
      )}
      <IconButton label={muted ? t.soundOn : t.mute} onClick={toggleSound}>
        {muted ? <VolumeX /> : <Volume2 />}
      </IconButton>
      {full !== null && !failed && (
        <IconButton
          className="fullscreen"
          label={full ? t.exitFullscreen : t.fullscreen}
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
  headerControl,
  onClose,
  className = "",
}: {
  title: string;
  children: ReactNode;
  headerControl?: ReactNode;
  onClose?: () => void;
  className?: string;
}) {
  const { t } = useLanguage();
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
          {headerControl}
          {onClose && (
            <IconButton className="close" label={t.close} onClick={onClose}>
              <X />
            </IconButton>
          )}
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function Invite({
  code,
  kind,
}: {
  code: string;
  kind: GameRules["kind"];
}) {
  const { t } = useLanguage();
  const [status, setStatus] = useState<
    "idle" | "sharing" | "copying" | "copied" | "manual"
  >("idle");
  const busy = status === "sharing" || status === "copying";
  const input = useRef<HTMLInputElement>(null);
  const url = tableURL(code, false, kind);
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
    setStatus("copying");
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
        /* Show a selectable link instead. */
      }
      field.remove();
      setStatus(success ? "copied" : "manual");
    }
  }
  async function share() {
    const data = {
      title: gameName(kind),
      text: t.inviteText(gameName(kind)),
      url,
    };
    try {
      if (
        navigator.share &&
        (!navigator.canShare || navigator.canShare(data))
      ) {
        setStatus("sharing");
        await navigator.share(data);
        setStatus("idle");
        return;
      }
    } catch (error) {
      // Dismissing a share sheet must leave the clipboard untouched.
      if (error instanceof Error && error.name === "AbortError") {
        setStatus("idle");
        return;
      }
    }
    await copy();
  }
  const copied = status === "copied";
  return (
    <div className="invite">
      <div className="invite-line">
        <div className="invite-code">
          <span aria-live="polite">{copied ? t.copied : t.roomCode}</span>
          <strong data-testid="room-code">{code}</strong>
        </div>
        <div className="invite-actions">
          <button
            className="small-button copy-link"
            type="button"
            onClick={copy}
            disabled={busy}
            aria-label={t.copy}
            title={t.copy}
          >
            {copied ? <Check /> : <Copy />}
            <span>{t.copy}</span>
          </button>
          <button
            className="small-button share-link"
            type="button"
            onClick={share}
            disabled={busy}
          >
            <Share2 />
            {t.share}
          </button>
        </div>
      </div>
      {status === "manual" && (
        <label>
          {t.shareLink}
          <input
            readOnly
            aria-label={t.inviteLink}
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
  const { language, t } = useLanguage();
  if (!error) return null;
  return (
    <div role="alert" className="error">
      {localizeError(language, error)}
      {clear && (
        <IconButton label={t.dismiss} onClick={clear}>
          <X />
        </IconButton>
      )}
    </div>
  );
}
