
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/requireAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
    const auth = await requireAdmin();

    if (auth.status === "UNAUTHENTICATED") {
        return NextResponse.json(
            { error: "Niste prijavljeni." },
            { status: 401 }
        );
    }

    if (auth.status === "FORBIDDEN") {
        return NextResponse.json(
            { error: "Nemate dozvolu za ovu akciju." },
            { status: 403 }
        );
    }

    try {
        const giveaways = await prisma.giveaway.findMany({
            where: {
                endsAt: {
                    lt: new Date(),
                },
            },
            select: {
                id: true,
                title: true,
                organizer: true,
                prize: true,
                endsAt: true,
                originalUrl: true,
                winnerCheckResult: true,
                winnerCheckCheckedAt: true,
                winnerCheckSummary: true,
                winnerCheckCandidates: true,
                winnerAnnouncementUrl: true,
                winnerAnnouncedAt: true,
            },
            orderBy: {
                endsAt: "desc",
            },
        });

        return NextResponse.json({
            success: true,
            total: giveaways.length,
            giveaways,
        });
    } catch (error) {
        console.error(
            "[Admin Expired Giveaways] Greška:",
            error
        );

        return NextResponse.json(
            { error: "Greška pri učitavanju isteklih nagradnih igara." },
            { status: 500 }
        );
    }
}
