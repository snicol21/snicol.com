import type { PublishedPost } from "./published-post";

export type SocialImage = {
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
};

function shareableCover(cover: PublishedPost["cover"]): cover is NonNullable<PublishedPost["cover"]> {
  if (cover === null) return false;
  if (typeof cover.alt !== "string" || cover.alt.length === 0) return false;
  if (typeof cover.width !== "number" || cover.width <= 0) return false;
  if (typeof cover.height !== "number" || cover.height <= 0) return false;
  return true;
}

export function postSocialImages(
  cover: PublishedPost["cover"],
  fallback: readonly SocialImage[],
  base: URL,
): readonly SocialImage[] {
  if (!shareableCover(cover)) return fallback;
  return [
    {
      url: new URL(cover.url, base).href,
      width: cover.width,
      height: cover.height,
      alt: cover.alt,
    },
  ];
}
