
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = {
  giveawayId: string;
  initialParticipated: boolean;
  isLoggedIn: boolean;
};


function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const output = new Uint8Array(buffer);

  for (let i = 0; i < rawData.length; ++i) {
    output[i] = rawData.charCodeAt(i);
  }

  return buffer;
}


export default function ParticipationButton({
  giveawayId,
  initialParticipated,
  isLoggedIn,
}: Props) {
  const router = useRouter();

  const [participated, setParticipated] = useState(initialParticipated);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notificationMessage, setNotificationMessage] = useState("");

  async function enablePushNotifications() {
    try {
      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        setNotificationMessage(
          "Ovaj preglednik ne podržava push notifikacije."
        );
        return;
      }

      if (Notification.permission === "denied") {
        setNotificationMessage(
          "Notifikacije su blokirane. Možeš ih omogućiti u postavkama preglednika."
        );
        return;
      }

      const permission = Notification.permission;

      const finalPermission =
        permission === "default"
          ? await Notification.requestPermission()
          : permission;

      if (finalPermission !== "granted") {
        setNotificationMessage(
          "Učešće je evidentirano. Notifikacije nisu omogućene."
        );
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!publicKey) {
        throw new Error("Nedostaje VAPID public key.");
      }

      const registration = await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          subscription: subscription.toJSON(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Pretplata nije sačuvana.");
      }

      setNotificationMessage(
        "Uspješno! Obavijestićemo te kada budu objavljeni dobitnici."
      );
    } catch (error) {
      console.error("Greška pri aktiviranju push notifikacija:", error);

      setNotificationMessage(
        "Učešće je evidentirano, ali aktiviranje notifikacija nije uspjelo."
      );
    }
  }

  async function handleParticipate() {
    if (!isLoggedIn) {
      router.push("/login");
      return;
    }

    if (participated || loading) return;

    setLoading(true);
    setError("");
    setNotificationMessage("");

    try {
      const response = await fetch(
        `/api/giveaways/${giveawayId}/participate`,
        {
          method: "POST",
          credentials: "same-origin",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Došlo je do greške.");
        return;
      }

      setParticipated(true);
      router.refresh();

      await enablePushNotifications();
    } catch {
      setError("Greška pri povezivanju. Pokušaj ponovo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={handleParticipate}
        disabled={loading || participated}
        className={`w-full rounded-xl px-4 py-3 text-sm font-semibold transition ${participated
            ? "cursor-default bg-green-100 text-green-800"
            : "bg-purple-600 text-white hover:bg-purple-700 disabled:opacity-60"
          }`}
      >
        {loading
          ? "Evidentiram..."
          : participated
            ? "✓ Evidentirano – igrao sam"
            : "Igrao sam"}
      </button>

      {error && (
        <p className="mt-2 text-sm text-red-600">{error}</p>
      )}

      {notificationMessage && (
        <p className="mt-2 text-sm text-purple-700">
          {notificationMessage}
        </p>
      )}
    </div>
  );
}
