
"use client";

import { useState } from "react";

type GiveawayImageProps = {
  photoId?: string | null;
  imageUrl?: string | null;
  alt: string;
  className?: string;
};

export default function GiveawayImage({
  photoId,
  imageUrl,
  alt,
  className,
}: GiveawayImageProps) {
  const [useFallback, setUseFallback] = useState(false);

  const src =
    photoId && !useFallback
      ? `/api/facebook-photo/${photoId}`
      : imageUrl;

  if (!src) return null;

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        if (photoId && !useFallback && imageUrl) {
          setUseFallback(true);
        }
      }}
    />
  );
}
