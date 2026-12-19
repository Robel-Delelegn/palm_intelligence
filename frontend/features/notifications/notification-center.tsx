"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bell, Check, X } from "lucide-react";
import {
  carePost,
  careRequest,
  dateLabel,
  type Notification,
  type NotificationList,
} from "@/lib/api/care";
import type { CareState } from "@/features/investigations/use-care";
import { useRecordText, useT } from "@/lib/i18n/language";

export function NotificationCenter({
  farmId,
  care,
  onOpen,
}: {
  farmId: string;
  care: CareState;
  onOpen: (id: string, panel?: string) => void;
}) {
  const t = useT();
  const tr = useRecordText();
  const dialog = useRef<HTMLDialogElement>(null);
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1;
    return () => {
      generation.current += 1;
    };
  }, [farmId]);
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [unreadItems, setUnreadItems] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  useEffect(() => {
    setOpen(false);
    setError("");
    setUnreadItems([]);
    setPending(null);
  }, [farmId]);
  useEffect(() => {
    if (!open || !unread || !farmId) return;
    const controller = new AbortController();
    careRequest<NotificationList>(
      farmId,
      "notifications?unread_only=true&limit=200",
      { signal: controller.signal },
    )
      .then((data) => {
        setUnreadItems(data.items);
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [open, unread, farmId, care.notifications]);
  async function follow(item: Notification) {
    const current = generation.current;
    setPending(item.notification_id);
    try {
      await carePost(farmId, `notifications/${item.notification_id}/read`);
      if (current !== generation.current) return;
      care.refresh();
      setOpen(false);
      onOpen(
        item.destination.case_id,
        item.destination.message_id ? "conversation" : "overview",
      );
    } catch (e) {
      if (current !== generation.current) return;
      setError(
        e instanceof Error ? e.message : t("Could not open this update."),
      );
    } finally {
      if (current === generation.current) setPending(null);
    }
  }
  const count = care.notifications?.unread_count || 0;
  const items = unread ? unreadItems : care.notifications?.items || [];
  return (
    <>
      <button
        className="icon-button care-bell"
        disabled={!farmId}
        onClick={() => setOpen(true)}
        aria-label={
          count
            ? t("Notifications, {count} unread", { count })
            : t("Notifications")
        }
      >
        <Bell size={20} />
        {count > 0 && <span>{count > 99 ? "99+" : count}</span>}
      </button>
      <dialog
        className="care-notifications"
        ref={dialog}
        onCancel={() => setOpen(false)}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
      >
        <div className="care-notification-body">
          <header>
            <div>
              <span className="eyebrow">{t("YOUR FARM, CONNECTED")}</span>
              <h2>
                {t("Updates")}
                <span>.</span>
              </h2>
            </div>
            <button
              className="icon-button"
              onClick={() => setOpen(false)}
              aria-label={t("Close notifications")}
            >
              <X size={20} />
            </button>
          </header>
          <div className="care-filter">
            <button aria-pressed={!unread} onClick={() => setUnread(false)}>
              {t("Recent updates")}
            </button>
            <button aria-pressed={unread} onClick={() => setUnread(true)}>
              {t("Unread")} <b>{count}</b>
            </button>
          </div>
          {(error || care.error) && (
            <p className="care-error" role="alert">
              {tr(error || care.error)}
              <button onClick={care.refresh}>{t("Retry")}</button>
            </p>
          )}
          {items.length === 0 ? (
            <div className="care-empty small">
              <Bell size={28} />
              <h3>{t("You’re up to date.")}</h3>
              <p>{t("New requests and findings will appear here.")}</p>
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.notification_id}
                className={`care-notification ${item.read_at ? "read" : ""}`}
                disabled={pending !== null}
                onClick={() => void follow(item)}
              >
                <span className="notification-dot">
                  {item.read_at && <Check size={12} />}
                </span>
                <span>
                  <strong>{tr(item.title)}</strong>
                  <p>{tr(item.body)}</p>
                  <time>{dateLabel(item.created_at)}</time>
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))
          )}
          {items.length === 200 && (
            <p className="care-muted">
              {unread
                ? t("Showing the latest 200 unread updates.")
                : t("Showing the latest 200 updates.")}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
