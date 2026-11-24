import type { PublishedPost } from "@/published-post";

export function BlogCover({ cover }: { readonly cover: NonNullable<PublishedPost["cover"]> }) {
  return (
    // The image optimizer is not served for CMS media. Width and height reserve the 16/9 box.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={cover.alt}
      className="blog-cover"
      height={cover.height}
      src={cover.url}
      width={cover.width}
    />
  );
}
