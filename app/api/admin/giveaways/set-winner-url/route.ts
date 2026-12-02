
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/requireAdmin";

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
        const url = String(body.url ?? "").trim();

        if (!id || !url) {
            return NextResponse.json(
                { error: "ID nagradne igre i link su obavezni." },
                { status: 400 }
            );
        }

        let parsedUrl: URL;

        try {
            parsedUrl = new URL(url);
        } catch {
            return NextResponse.json(
                { error: "Uneseni link nije ispravan." },
                { status: 400 }
            );
        }

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return NextResponse.json(
                { error: "Link mora počinjati sa http:// ili https://." },
                { status: 400 }
            );
        }

        const giveaway = await prisma.giveaway.findUnique({
            where: { id },
            select: {
                id: true,
                winnerAnnouncedAt: true,
            },
        });

        if (!giveaway) {
            return NextResponse.json(
                { error: "Nagradna igra nije pronađena." },
                { status: 404 }
            );
        }

        if (giveaway.winnerAnnouncedAt) {
            return NextResponse.json(
                { error: "Dobitnici su već potvrđeni. Link se ne može mijenjati." },
                { status: 409 }
            );
        }

        await prisma.giveaway.update({
            where: { id },
            data: {
                winnerAnnouncementUrl: parsedUrl.toString(),
            },
        });

        return NextResponse.json({
            success: true,
            message: "Link objave o dobitnicima je uspješno sačuvan.",
        });
    } catch (error) {
        console.error("[Set Winner URL] Greška:", error);

        return NextResponse.json(
            { error: "Greška pri čuvanju linka." },
            { status: 500 }
        );
    }
}
