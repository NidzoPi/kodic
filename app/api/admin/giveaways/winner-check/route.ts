import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/requireAdmin";
import { GET as runWinnerCron } from "@/app/api/cron/check-giveaway-winners/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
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
        const body = await request.json();
        const id = body?.id;

        if (typeof id !== "string" || !id.trim()) {
            return NextResponse.json(
                { error: "Nedostaje ID nagradne igre." },
                { status: 400 }
            );
        }

        const secret = process.env.CRON_SECRET;

        if (!secret) {
            return NextResponse.json(
                { error: "CRON_SECRET nije podešen." },
                { status: 500 }
            );
        }

        const cronRequest = new Request(
            `http://localhost/api/cron/check-giveaway-winners?id=${encodeURIComponent(id)}&force=1`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${secret}`,
                },
            }
        );

        const response = await runWinnerCron(cronRequest);
        const result = await response.json();

        return NextResponse.json(result, {
            status: response.status,
        });
    } catch (error) {
        console.error("[Admin Winner Check] Greška:", error);

        return NextResponse.json(
            { error: "Greška pri provjeri nagradne igre." },
            { status: 500 }
        );
    }
}