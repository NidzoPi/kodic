
"use client";

import { useEffect, useState } from "react";

type Giveaway = {
    id: string;
    title: string;
    organizer: string | null;
    prize: string | null;
    endsAt: string;
    originalUrl: string | null;
    winnerCheckResult: boolean | null;
    winnerCheckCheckedAt: string | null;
    winnerCheckSummary: string | null;
    winnerAnnouncementUrl: string | null;
    winnerAnnouncedAt: string | null;
    winnerCheckCandidates: WinnerCheckCandidate[] | null;
};
type WinnerCheckCandidate = {
    title: string;
    url: string;
    score: number;
    reasons: string[];
    detectedPhrases: string[];
    relevantText: string | null;
};

export default function ExpiredGiveawaysPage() {
    const [giveaways, setGiveaways] = useState<Giveaway[]>([]);
    const [loading, setLoading] = useState(true);
    const [checkingId, setCheckingId] = useState<string | null>(null);
    const [checkingAll, setCheckingAll] = useState(false);
    const [message, setMessage] = useState("");
    const [editingUrlId, setEditingUrlId] = useState<string | null>(null);
    const [manualWinnerUrl, setManualWinnerUrl] = useState("");
    const [savingUrl, setSavingUrl] = useState(false);

    async function loadGiveaways() {
        try {
            setLoading(true);

            const response = await fetch("/api/admin/giveaways/expired");
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Greška pri učitavanju.");
            }

            setGiveaways(data.giveaways || []);
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Greška."
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadGiveaways();
    }, []);


    async function confirmWinners(giveaway: Giveaway) {
        const confirmed = window.confirm(
            `Da li potvrđuješ da su objavljeni dobitnici za nagradnu igru "${giveaway.title}"?\n\nNakon potvrde, sistem će evidentirati odobrenje.`
        );

        if (!confirmed) return;

        try {
            setCheckingId(giveaway.id);
            setMessage("");

            const response = await fetch(
                "/api/admin/giveaways/confirm-winners",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ id: giveaway.id }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Potvrda nije uspjela.");
            }

            setMessage(data.message || "Dobitnici su potvrđeni.");
            await loadGiveaways();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Greška pri potvrdi."
            );
        } finally {
            setCheckingId(null);
        }
    }

    async function saveWinnerUrl(id: string) {
        try {
            setSavingUrl(true);
            setMessage("");

            const response = await fetch(
                "/api/admin/giveaways/set-winner-url",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        id,
                        url: manualWinnerUrl,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Čuvanje linka nije uspjelo.");
            }

            setMessage(data.message || "Link je sačuvan.");
            setEditingUrlId(null);
            setManualWinnerUrl("");

            await loadGiveaways();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Greška pri čuvanju linka."
            );
        } finally {
            setSavingUrl(false);
        }
    }


    async function checkGiveaway(id: string) {
        try {
            setCheckingId(id);
            setMessage("");

            const response = await fetch(
                "/api/admin/giveaways/winner-check",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ id }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Provjera nije uspjela.");
            }

            setMessage(data.message || "Provjera je završena.");
            await loadGiveaways();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Greška pri provjeri."
            );
        } finally {
            setCheckingId(null);
        }
    }

    async function checkAll() {
        if (checkingAll || giveaways.length === 0) return;

        const pending = giveaways.filter(
            (giveaway) => !giveaway.winnerAnnouncementUrl
        );

        if (pending.length === 0) {
            setMessage("Sve nagradne igre već imaju pronađenu objavu.");
            return;
        }

        setCheckingAll(true);
        setMessage(`Pokrećem provjeru (${pending.length} nagradnih igara)...`);

        let completed = 0;
        let failed = 0;

        for (const giveaway of pending) {
            setCheckingId(giveaway.id);

            try {
                const response = await fetch(
                    "/api/admin/giveaways/winner-check",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ id: giveaway.id }),
                    }
                );

                if (!response.ok) {
                    failed++;
                }
            } catch {
                failed++;
            }

            completed++;
            setMessage(
                `Provjereno ${completed}/${pending.length}. Grešaka: ${failed}.`
            );

            await loadGiveaways();
        }

        setCheckingId(null);
        setCheckingAll(false);
        setMessage(
            `Završeno. Provjereno: ${completed}. Grešaka: ${failed}.`
        );
        await loadGiveaways();
    }

    function getStatus(giveaway: Giveaway) {
        if (giveaway.winnerAnnouncementUrl) {
            return {
                label: "Pronađena objava",
                className: "text-green-700 bg-green-100",
            };
        }

        if (giveaway.winnerCheckResult === false) {
            return {
                label: "Provjereno – nije pronađeno",
                className: "text-yellow-700 bg-yellow-100",
            };
        }

        if (giveaway.winnerCheckResult === true) {
            return {
                label: "Moguć rezultat",
                className: "text-blue-700 bg-blue-100",
            };
        }

        return {
            label: "Nije provjereno",
            className: "text-gray-700 bg-gray-100",
        };
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold">
                        Istekle nagradne igre
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Pregled i provjera objava o dobitnicima.
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={loadGiveaways}
                        disabled={loading || checkingAll}
                        className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                    >
                        Osvježi
                    </button>

                    <button
                        onClick={checkAll}
                        disabled={loading || checkingAll || giveaways.length === 0}
                        className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                    >
                        {checkingAll ? "Provjera u toku..." : "Provjeri sve"}
                    </button>
                </div>
            </div>

            {message && (
                <div className="rounded-lg border bg-gray-50 p-3 text-sm">
                    {message}
                </div>
            )}

            <div className="text-sm text-gray-500">
                Ukupno isteklih nagradnih igara:{" "}
                <strong>{giveaways.length}</strong>
            </div>

            {loading ? (
                <p className="py-8 text-center text-gray-500">
                    Učitavanje...
                </p>
            ) : giveaways.length === 0 ? (
                <div className="rounded-xl border p-8 text-center text-gray-500">
                    Nema isteklih nagradnih igara.
                </div>
            ) : (
                <div className="space-y-4">
                    {giveaways.map((giveaway) => {
                        const status = getStatus(giveaway);

                        return (
                            <div
                                key={giveaway.id}
                                className="rounded-xl border bg-white p-4 shadow-sm"
                            >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                    <div className="min-w-0 flex-1 space-y-2">
                                        <h2 className="font-semibold">
                                            {giveaway.title}
                                        </h2>

                                        <div className="text-sm text-gray-600">
                                            Organizator:{" "}
                                            {giveaway.organizer || "Nepoznato"}
                                        </div>

                                        {giveaway.prize && (
                                            <div className="text-sm text-gray-600">
                                                Nagrada: {giveaway.prize}
                                            </div>
                                        )}

                                        <div className="text-sm text-gray-500">
                                            Istekla:{" "}
                                            {new Date(giveaway.endsAt).toLocaleDateString(
                                                "sr-Latn-RS"
                                            )}
                                        </div>

                                        <div>
                                            <span
                                                className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${status.className}`}
                                            >
                                                {status.label}
                                            </span>
                                        </div>

                                        {giveaway.winnerCheckSummary && (
                                            <p className="text-sm text-gray-600">
                                                {giveaway.winnerCheckSummary}
                                            </p>
                                        )}
                                        {giveaway.winnerCheckCandidates &&
                                            giveaway.winnerCheckCandidates.length > 0 && (
                                                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                                                    <h3 className="mb-3 text-sm font-semibold text-amber-900">
                                                        Mogući izvori ({giveaway.winnerCheckCandidates.length})
                                                    </h3>

                                                    <div className="space-y-3">
                                                        {giveaway.winnerCheckCandidates.map((candidate, index) => (
                                                            <div
                                                                key={`${candidate.url}-${index}`}
                                                                className="rounded-lg border border-amber-200 bg-white p-3"
                                                            >
                                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                                    <a
                                                                        href={candidate.url}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="text-sm font-medium text-blue-700 hover:underline"
                                                                    >
                                                                        {candidate.title || candidate.url}
                                                                    </a>

                                                                    <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-600">
                                                                        Score: {candidate.score}
                                                                    </span>
                                                                </div>

                                                                {candidate.detectedPhrases.length > 0 && (
                                                                    <div className="mt-2">
                                                                        <p className="text-xs font-semibold text-gray-500">
                                                                            Pronađene fraze:
                                                                        </p>
                                                                        <div className="mt-1 flex flex-wrap gap-1">
                                                                            {candidate.detectedPhrases.map((phrase, i) => (
                                                                                <span
                                                                                    key={i}
                                                                                    className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-800"
                                                                                >
                                                                                    {phrase}
                                                                                </span>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                {candidate.reasons.length > 0 && (
                                                                    <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-gray-600">
                                                                        {candidate.reasons.map((reason, i) => (
                                                                            <li key={i}>{reason}</li>
                                                                        ))}
                                                                    </ul>
                                                                )}

                                                                {candidate.relevantText && (
                                                                    <p className="mt-2 rounded bg-gray-50 p-2 text-xs text-gray-600">
                                                                        {candidate.relevantText}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                        {giveaway.winnerCheckCheckedAt && (
                                            <p className="text-xs text-gray-400">
                                                Posljednja provjera:{" "}
                                                {new Date(
                                                    giveaway.winnerCheckCheckedAt
                                                ).toLocaleString("sr-Latn-RS")}
                                            </p>
                                        )}

                                        <div className="flex flex-wrap gap-4 pt-1 text-sm">
                                            {giveaway.originalUrl && (
                                                <a
                                                    href={giveaway.originalUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-blue-600 hover:underline"
                                                >
                                                    Originalna nagradna igra
                                                </a>
                                            )}

                                            {giveaway.winnerAnnouncementUrl && (
                                                <a
                                                    href={giveaway.winnerAnnouncementUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="font-medium text-green-700 hover:underline"
                                                >
                                                    Objavu o dobitniku
                                                </a>
                                            )}

                                            {!giveaway.winnerAnnouncedAt && (
                                                <div className="space-y-2">
                                                    {editingUrlId === giveaway.id ? (
                                                        <div className="flex flex-col gap-2 sm:flex-row">
                                                            <input
                                                                type="url"
                                                                value={manualWinnerUrl}
                                                                onChange={(e) => setManualWinnerUrl(e.target.value)}
                                                                placeholder="Unesi link objave o dobitnicima"
                                                                className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
                                                            />

                                                            <button
                                                                onClick={() => saveWinnerUrl(giveaway.id)}
                                                                disabled={savingUrl || !manualWinnerUrl.trim()}
                                                                className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                                                            >
                                                                {savingUrl ? "Čuvam..." : "Sačuvaj link"}
                                                            </button>

                                                            <button
                                                                onClick={() => {
                                                                    setEditingUrlId(null);
                                                                    setManualWinnerUrl("");
                                                                }}
                                                                disabled={savingUrl}
                                                                className="rounded-lg border px-4 py-2 text-sm"
                                                            >
                                                                Odustani
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            onClick={() => {
                                                                setEditingUrlId(giveaway.id);
                                                                setManualWinnerUrl(giveaway.winnerAnnouncementUrl || "");
                                                            }}
                                                            className="text-sm font-medium text-purple-700 hover:underline"
                                                        >
                                                            {giveaway.winnerAnnouncementUrl
                                                                ? "Promijeni link dobitnika"
                                                                : "Unesi link dobitnika"}
                                                        </button>
                                                    )}
                                                </div>
                                            )}


                                            {giveaway.winnerAnnouncementUrl && !giveaway.winnerAnnouncedAt && (
                                                <button
                                                    onClick={() => confirmWinners(giveaway)}
                                                    disabled={checkingId !== null || checkingAll}
                                                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                                                >
                                                    {checkingId === giveaway.id
                                                        ? "Potvrđujem..."
                                                        : "Potvrdi objavu dobitnika"}
                                                </button>
                                            )}

                                            {giveaway.winnerAnnouncedAt && (
                                                <span className="text-sm font-medium text-green-700">
                                                    ✓ Dobitnici potvrđeni
                                                </span>
                                            )}

                                        </div>
                                    </div>

                                    <button
                                        onClick={() => checkGiveaway(giveaway.id)}
                                        disabled={checkingAll || checkingId !== null}
                                        className="shrink-0 rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                                    >
                                        {checkingId === giveaway.id
                                            ? "Provjeravam..."
                                            : "Provjeri rezultate"}
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
