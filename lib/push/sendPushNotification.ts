
import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT;

if (!publicKey || !privateKey || !subject) {
    throw new Error("Nedostaju VAPID environment varijable.");
}

webpush.setVapidDetails(subject, publicKey, privateKey);

type PushPayload = {
    title: string;
    body: string;
    url?: string;
};

export async function sendPushNotification(
    userId: string,
    payload: PushPayload
) {
    const subscriptions = await prisma.pushSubscription.findMany({
        where: { userId },
    });

    const results = await Promise.allSettled(
        subscriptions.map(async (subscription) => {
            try {
                await webpush.sendNotification(
                    {
                        endpoint: subscription.endpoint,
                        keys: {
                            p256dh: subscription.p256dh,
                            auth: subscription.auth,
                        },
                    },
                    JSON.stringify(payload)
                );
            } catch (error: unknown) {
                const statusCode =
                    typeof error === "object" &&
                    error !== null &&
                    "statusCode" in error
                        ? (error as { statusCode?: number }).statusCode
                        : undefined;

                if (statusCode === 404 || statusCode === 410) {
                    await prisma.pushSubscription.delete({
                        where: { id: subscription.id },
                    });
                }

                throw error;
            }
        })
    );

    return {
        total: subscriptions.length,
        sent: results.filter((result) => result.status === "fulfilled").length,
        failed: results.filter((result) => result.status === "rejected").length,
    };
}
