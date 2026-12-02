
"use client";

import { useEffect, useState } from "react";

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [browser, setBrowser] = useState<"facebook" | "iphone" | "android" | "other">("other");

  useEffect(() => {
    const ua = navigator.userAgent;

    if (/FBAN|FBAV|Instagram/i.test(ua)) {
      setBrowser(/iPhone|iPad|iPod/i.test(ua) ? "iphone" : "facebook");
    } else if (/iPhone|iPad|iPod/i.test(ua)) {
      setBrowser("iphone");
    } else if (/Android/i.test(ua)) {
      setBrowser("android");
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) {
      setShowInstructions((previous) => !previous);
      return;
    }

    const promptEvent = installPrompt;
    await promptEvent.prompt();

    const { outcome } = await promptEvent.userChoice;

    if (outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  const instructions = {
    facebook: {
      title: "Instalacija na Androidu",
      steps: [
        "Pritisni meni sa tri tačke (⋮) u Facebook browseru.",
        "Izaberi „Open in Chrome“ (Otvori u Chromeu).",
        "U Chromeu otvori meni (⋮) i izaberi „Install app“ ili „Add to Home screen“.",
      ],
    },
    iphone: {
      title: "Instalacija na iPhoneu",
      steps: [
        "Otvori meni Facebook browsera i izaberi „Open in Safari“.",
        "U Safariju pritisni dugme Share (kvadrat sa strelicom nagore).",
        "Izaberi „Add to Home Screen“ (Dodaj na početni ekran).",
        "Potvrdi izbor pritiskom na „Add“.",
      ],
    },
    android: {
      title: "Instalacija na Androidu",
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

  const currentInstructions = instructions[browser];

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={handleInstall}
        className="
          inline-flex items-center justify-center gap-2
          rounded-xl border border-white/40 bg-white/10
          px-6 py-2.5 text-sm font-medium text-white
          backdrop-blur-sm transition
          hover:bg-white/20 hover:border-white/60
        "
      >
        <span>📱</span>
        <span>
          {installPrompt ? "Instaliraj Kodić" : "Kako instalirati Kodić?"}
        </span>
      </button>

      {showInstructions && (
        <div className="mt-4 rounded-xl border border-white/20 bg-white/10 p-4 text-left text-white">
          <h3 className="font-semibold">{currentInstructions.title}</h3>

          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-purple-50">
            {currentInstructions.steps.map((step, index) => (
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
