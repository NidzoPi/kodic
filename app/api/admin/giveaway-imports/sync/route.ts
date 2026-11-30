
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/requireAdmin";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v26.0";

type MetaPage = {
  id: string;
  name: string;
};

type MetaAttachment = {
  media_type?: string;
  target?: {
    id?: string;
  };
  url?: string;
  subattachments?: {
    data?: MetaAttachment[];
  };
};

type MetaPost = {
  id: string;
  message?: string;
  created_time?: string;
  permalink_url?: string;
  full_picture?: string;
  attachments?: {
    data?: MetaAttachment[];
  };
};

type MetaResponse<T> = {
  data?: T;
  error?: {
    message?: string;
    type?: string;
    code?: number;
  };
};

async function checkAdmin() {
  const result = await requireAdmin();

  if (result.status === "UNAUTHENTICATED") {
    return NextResponse.json(
      { error: "Niste prijavljeni." },
      { status: 401 }
    );
  }

  if (result.status !== "OK" || result.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Nemate dozvolu za ovu akciju." },
      { status: 403 }
    );
  }

  return null;
}

async function graphRequest<T>(
  url: URL,
  token: string
): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const result = (await response.json()) as MetaResponse<T>;

  if (!response.ok || result.error) {
    throw new Error(
      result.error?.message ||
      `Facebook API greška: ${response.status}`
    );
  }

  return result as T;
}

// Izdvajanje ID-jeva fotografija, uključujući fotografije iz albuma.
function extractPhotoIds(
  attachments?: MetaAttachment[]
): string[] {
  const photoIds: string[] = [];

  function collect(items?: MetaAttachment[]) {
    if (!items) return;

    for (const attachment of items) {
      if (
        attachment.media_type === "photo" &&
        attachment.target?.id
      ) {
        photoIds.push(attachment.target.id);
      }

      if (attachment.subattachments?.data) {
        collect(attachment.subattachments.data);
      }
    }
  }

  collect(attachments);

  return [...new Set(photoIds)];
}

export async function POST() {
  try {
    const authError = await checkAdmin();
    if (authError) return authError;

    const pageId = process.env.META_PAGE_ID;
    const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

    if (!pageId || !accessToken) {
      return NextResponse.json(
        {
          error:
            "Nedostaje META_PAGE_ID ili META_PAGE_ACCESS_TOKEN u .env fajlu.",
        },
        { status: 500 }
      );
    }

    // 1. Podaci o Facebook stranici
    const pageUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}`
    );

    pageUrl.searchParams.set("fields", "id,name");

    const page = await graphRequest<MetaPage>(
      pageUrl,
      accessToken
    );

    // 2. Posljednjih 100 objava sa stranice
    // Koristimo /feed jer smo potvrdili da radi sa Page Access Tokenom.
    const postsUrl = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${pageId}/feed`
    );

    postsUrl.searchParams.set(
      "fields",
      "id,message,created_time,permalink_url,full_picture,attachments{media_type,target,url,subattachments{media_type,target,url}}"
    );

    postsUrl.searchParams.set("limit", "100");

    const postsResult = await graphRequest<{
      data: MetaPost[];
    }>(postsUrl, accessToken);

    const posts = postsResult.data || [];

    // 3. Priprema objava i ID-jeva fotografija
    const imports = posts
      .filter((post) => post.id && post.permalink_url)
      .map((post) => ({
        sourcePostId: post.id,
        sourcePageId: page.id,
        sourcePageName: page.name,
        description: post.message?.trim() || null,
        imageUrl: post.full_picture || null,
        facebookPhotoIds: extractPhotoIds(
          post.attachments?.data
        ),
        originalUrl: post.permalink_url!,
        publishedAt: post.created_time
          ? new Date(post.created_time)
          : null,
      }));

    // 4. Kreiranje novih i ažuriranje postojećih objava.
    // Status i veza sa Giveaway zapisom ostaju netaknuti.
    let imported = 0;
    let updated = 0;

    for (const item of imports) {
      const existing = await prisma.giveawayImport.findUnique({
        where: {
          sourcePostId: item.sourcePostId,
        },
        select: {
          id: true,
          giveawayId: true,
        },
      });

      if (existing) {
        await prisma.giveawayImport.update({
          where: {
            sourcePostId: item.sourcePostId,
          },
          data: {
            sourcePageId: item.sourcePageId,
            sourcePageName: item.sourcePageName,
            description: item.description,
            imageUrl: item.imageUrl,
            facebookPhotoIds: item.facebookPhotoIds,
            originalUrl: item.originalUrl,
            publishedAt: item.publishedAt,
            lastSyncedAt: new Date(),
          },
        });
        if (existing.giveawayId) {
          await prisma.giveaway.update({
            where: {
              id: existing.giveawayId,
            },
            data: {
              facebookPhotoIds: item.facebookPhotoIds,
            },
          });
        }

        updated++;
      } else {
        await prisma.giveawayImport.create({
          data: {
            ...item,
            lastSyncedAt: new Date(),
          },
        });

        imported++;
      }
    }

    return NextResponse.json({
      success: true,
      page: page.name,
      fetched: posts.length,
      imported,
      updated,
      skipped: imports.length - imported - updated,
      postsWithPhotos: imports.filter(
        (item) => item.facebookPhotoIds.length > 0
      ).length,
      message: `Sinhronizacija završena. Dodano: ${imported}, ažurirano: ${updated}.`,
    });
  } catch (error) {
    console.error(
      "Facebook Graph API sync greška:",
      error
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Greška pri uvozu Facebook objava.",
      },
      { status: 500 }
    );
  }
}
