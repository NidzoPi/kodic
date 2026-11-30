
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || "v26.0";

type FacebookImage = {
  source: string;
  width?: number;
  height?: number;
};

type FacebookPhotoResponse = {
  images?: FacebookImage[];
  error?: {
    message?: string;
  };
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    const { photoId } = await context.params;

    // Provjera ID-ja fotografije
    if (!/^\d+$/.test(photoId)) {
      return NextResponse.json(
        { error: "Neispravan ID fotografije." },
        { status: 400 }
      );
    }

    const accessToken = process.env.META_PAGE_ACCESS_TOKEN;

    if (!accessToken) {
      return NextResponse.json(
        { error: "Facebook token nije konfigurisan." },
        { status: 500 }
      );
    }

    // Traženje aktuelnih URL-ova fotografije od Facebooka
    const url = new URL(
      `https://graph.facebook.com/${GRAPH_VERSION}/${photoId}`
    );

    url.searchParams.set("fields", "images");

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    const result =
      (await response.json()) as FacebookPhotoResponse;

    if (!response.ok || result.error) {
      console.error(
        "Facebook photo API greška:",
        result.error?.message || response.status
      );

      return NextResponse.json(
        { error: "Facebook fotografija nije dostupna." },
        {
          status: 502,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const images = result.images || [];

    if (images.length === 0) {
      return NextResponse.json(
        { error: "Fotografija nema dostupne slike." },
        { status: 404 }
      );
    }

    // Odabir najveće dostupne fotografije
    const largestImage = images.reduce((largest, current) => {
      const largestSize =
        (largest.width || 0) * (largest.height || 0);

      const currentSize =
        (current.width || 0) * (current.height || 0);

      return currentSize > largestSize ? current : largest;
    });

    return NextResponse.redirect(largestImage.source, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Greška pri učitavanju Facebook fotografije:", error);

    return NextResponse.json(
      { error: "Greška pri učitavanju fotografije." },
      { status: 500 }
    );
  }
}
