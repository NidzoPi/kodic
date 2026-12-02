
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/currentUser";

export async function POST(request: Request) {
    try {
        const user = await getCurrentUser();

        if (!user) {
            return NextResponse.json(
                { error: "Morate biti prijavljeni." },
                { status: 401 }
            );
        }

        const body = await request.json();
        const subscription = body.subscription;

        if (
            !subscription ||
            typeof subscription.endpoint !== "string" ||
            typeof subscription.keys?.p256dh !== "string" ||
            typeof subscription.keys?.auth !== "string"
        ) {
            return NextResponse.json(
                { error: "Neispravna push pretplata." },
                { status: 400 }
            );
        }

        await prisma.pushSubscription.upsert({
            where: {
                endpoint: subscription.endpoint,
            },
            update: {
                userId: user.id,
                p256dh: subscription.keys.p256dh,
                auth: subscription.keys.auth,
            },
            create: {
                endpoint: subscription.endpoint,
                p256dh: subscription.keys.p256dh,
                auth: subscription.keys.auth,
                userId: user.id,
            },
        });

        return NextResponse.json({
            success: true,
            message: "Push pretplata je sačuvana.",
        });
    } catch (error) {
        console.error("Greška pri čuvanju push pretplate:", error);

        return NextResponse.json(
            { error: "Nije moguće sačuvati push pretplatu." },
            { status: 500 }
        );
    }
}
