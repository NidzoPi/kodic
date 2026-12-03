
"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
}

type BrowserType = "facebook" | "iphone" | "android" | "other";

export default function InstallAppButton() {
  const [ready, setReady] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installAccepted, setInstallAccepted] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [browser, setBrowser] = useState<BrowserType>("other");

  useEffect(() => {
    const ua = navigator.userAgent;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (standalone) {
      setIsInstalled(true);
    }

    if (/FBAN|FBAV|Instagram/i.test(ua)) {
      setBrowser(/iPhone|iPad|iPod/i.test(ua) ? "iphone" : "facebook");
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      setBrowser("iphone");
    } else if (/Android/i.test(ua)) {
      setBrowser("android");
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setJustInstalled(true);
      setInstalling(false);
      setInstallAccepted(false);
      setShowInstructions(false);
      setInstallPrompt(null);
    };

    window.addEventListener(
      "beforeinstallprompt",
      handleBeforeInstallPrompt
    );

    window.addEventListener("appinstalled", handleAppInstalled);

    setReady(true);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );

      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstructions((previous) => !previous);
      return;
    }

    try {
      setInstalling(true);
      setShowInstructions(false);

      const promptEvent = installPrompt;

      await promptEvent.prompt();

      const { outcome } = await promptEvent.userChoice;

      setInstallPrompt(null);

      if (outcome === "accepted") {
        setInstallAccepted(true);
      } else {
        setInstalling(false);
      }
    } catch (error) {
      console.error("Greška pri instalaciji Kodića:", error);
      setInstalling(false);
      setInstallPrompt(null);
    }
  };

  const instructions = {
    facebook: {
      title: "Instalacija Kodića na Androidu",
      steps: [
        "Pritisni meni sa tri  tačke (⋯) u gornjem desnom uglu.",
        "Izaberi „Otvori u pretraživaču (Open in browser)“.",
        "Klikni na „Instaliraj Kodić“ i aplikacija će se automatski instalirati.",
      ],
    },
    iphone: {
      title: "Instalacija Kodića na iPhoneu",
      steps: [
        "Otvori meni Facebook browsera i izaberi „Open in Safari“.",
        "U Safariju pritisni dugme Share (kvadrat sa strelicom nagore).",
        "Izaberi „Add to Home Screen“ (Dodaj na početni ekran).",
        "Potvrdi izbor pritiskom na „Add“.",
      ],
    },
    android: {
      title: "Instalacija Kodića na Androidu",
      steps: [
        "Otvori meni preglednika (⋮).",
        "Izaberi „Install app“ ili „Add to Home screen“.",
        "Potvrdi instalaciju Kodića.",
      ],
    },
    other: {
      title: "Kako instalirati Kodić",
      steps: [
        "Otvori meni svog preglednika.",
        "Pronađi opciju „Install app“ ili „Add to Home Screen“.",
        "Potvrdi instalaciju.",
      ],
    },
  };

  if (!ready || (isInstalled && !justInstalled)) {
    return null;
  }

  if (justInstalled) {
    return (
      <div className="mt-4 rounded-xl border border-green-300 bg-green-500/20 px-5 py-4 text-center text-white">
        <div className="text-2xl">🎉</div>
        <p className="mt-2 font-semibold">
          Kodić je uspješno instaliran!
        </p>
        <p className="mt-1 text-sm text-purple-100">
          Pronađi aplikaciju na svom početnom ekranu.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-4">
      {!installAccepted && (
        <button
          type="button"
          onClick={handleInstall}
          disabled={installing}
          className="
            inline-flex items-center justify-center gap-2
            rounded-xl border border-white/40 bg-white/10
            px-6 py-2.5 text-sm font-medium text-white
            backdrop-blur-sm transition
            hover:bg-white/20 hover:border-white/60
            disabled:cursor-wait disabled:opacity-70
          "
        >
          <span>📱</span>
          <span>Instaliraj Kodić</span>
        </button>
      )}

      {installing && (
        <div className="mt-4 rounded-xl border border-white/20 bg-white/10 p-4 text-white">
          <p className="mb-3 text-center text-sm font-medium">
            Pokrećemo instalaciju Kodića...
          </p>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/20">
            <div className="h-full w-1/3 animate-[install-progress_1.5s_ease-in-out_infinite] rounded-full bg-white" />
          </div>

          <p className="mt-3 text-center text-xs text-purple-100">
            Sačekaj da preglednik završi instalaciju.
          </p>
        </div>
      )}

      {installAccepted && !justInstalled && (
        <div className="mt-4 rounded-xl border border-white/20 bg-white/10 p-4 text-center text-white">
          <p className="font-semibold">
            Potvrda instalacije je primljena!
          </p>
          <p className="mt-1 text-sm text-purple-100">
            Preglednik završava instalaciju Kodića.
          </p>
        </div>
      )}

      {showInstructions && (
        <div className="mt-4 rounded-xl border border-white/20 bg-white/10 p-4 text-left text-white">
          <h3 className="font-semibold">
            {instructions[browser].title}
          </h3>

          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-purple-50">
            {instructions[browser].steps.map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>

          <button
            type="button"
            onClick={() => setShowInstructions(false)}
            className="mt-4 text-sm font-medium text-white underline"
          >
            Zatvori uputstvo
          </button>
        </div>
      )}
    </div>
  );
}
