
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { sendPushNotification } from "@/lib/push/sendPushNotification";

export async function POST(request: NextRequest) {
    try {
        const auth = await requireAdmin();

        if (auth.status === "UNAUTHENTICATED") {
            return NextResponse.json(
                { error: "Niste prijavljeni." },
                { status: 401 }
            );
        }

        if (auth.status !== "OK" || auth.user.role !== "ADMIN") {
            return NextResponse.json(
                { error: "Nemate dozvolu za ovu akciju." },
                { status: 403 }
            );
        }

        const body = await request.json();
        const id = String(body.id ?? "").trim();

        if (!id) {
            return NextResponse.json(
                { error: "Nedostaje ID nagradne igre." },
                { status: 400 }
            );
        }

        const giveaway = await prisma.giveaway.findUnique({
            where: { id },
            select: {
                id: true,
                title: true,
                winnerAnnouncementUrl: true,
                winnerAnnouncedAt: true,
            },
        });

        if (!giveaway) {
            return NextResponse.json(
                { error: "Nagradna igra nije pronađena." },
                { status: 404 }
            );
        }

        if (!giveaway.winnerAnnouncementUrl) {
            return NextResponse.json(
                { error: "Nije pronađen link do objave o dobitnicima." },
                { status: 400 }
            );
        }

        if (giveaway.winnerAnnouncedAt) {
            return NextResponse.json(
                { error: "Dobitnici su već ručno potvrđeni." },
                { status: 409 }
            );
        }

        // Potvrda se izvršava samo jednom.
        const confirmation = await prisma.giveaway.updateMany({
            where: {
                id,
                winnerAnnouncedAt: null,
            },
            data: {
                winnerAnnouncedAt: new Date(),
            },
        });

        if (confirmation.count === 0) {
            return NextResponse.json(
                { error: "Dobitnici su već ručno potvrđeni." },
                { status: 409 }
            );
        }

        // Pronalazimo korisnike koji su kliknuli "Igrao sam".
        const participations = await prisma.giveawayParticipation.findMany({
            where: { giveawayId: id },
            select: { userId: true },
        });

        // Kreiramo evidenciju za svakog učesnika.
        // skipDuplicates sprečava kreiranje duplih evidencija.
        await prisma.giveawayWinnerNotification.createMany({
            data: participations.map((participation) => ({
                giveawayId: id,
                userId: participation.userId,
                status: "PENDING" as const,
            })),
            skipDuplicates: true,
        });

        let sent = 0;
        let failed = 0;

        // Šaljemo notifikacije korisnicima.
        for (const participation of participations) {
            const notification =
                await prisma.giveawayWinnerNotification.findUnique({
                    where: {
                        giveawayId_userId: {
                            giveawayId: id,
                            userId: participation.userId,
                        },
                    },
                });

            if (!notification || notification.status === "SENT") {
                continue;
            }

            try {
                const result = await sendPushNotification(
                    participation.userId,
                    {
                        title: "Objavljeni su dobitnici!",
                        body: `Provjeri rezultate nagradne igre: ${giveaway.title}`,
                        url: giveaway.winnerAnnouncementUrl,
                    }
                );

                if (result.sent > 0) {
                    await prisma.giveawayWinnerNotification.update({
                        where: { id: notification.id },
                        data: {
                            status: "SENT",
                            sentAt: new Date(),
                            error: null,
                        },
                    });

                    sent++;
                } else {
                    await prisma.giveawayWinnerNotification.update({
                        where: { id: notification.id },
                        data: {
                            status: "FAILED",
                            error:
                                result.total === 0
                                    ? "Korisnik nema aktivnu push pretplatu."
                                    : `Slanje nije uspjelo. Neuspješnih uređaja: ${result.failed}`,
                        },
                    });

                    failed++;
                }
            } catch (error) {
                console.error(
                    `[Confirm Winners] Push greška za korisnika ${participation.userId}:`,
                    error
                );

                await prisma.giveawayWinnerNotification.update({
                    where: { id: notification.id },
                    data: {
                        status: "FAILED",
                        error: "Greška pri slanju push notifikacije.",
                    },
                });

                failed++;
            }
        }

        return NextResponse.json({
            success: true,
            message: `Potvrđeni su dobitnici za: ${giveaway.title}`,
            notifications: {
                participants: participations.length,
                sent,
                failed,
            },
        });
    } catch (error) {
        console.error("[Confirm Winners] Greška:", error);

        return NextResponse.json(
            { error: "Greška pri potvrdi objave dobitnika." },
            { status: 500 }
        );
    }
}
