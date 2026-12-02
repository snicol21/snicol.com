import React from "react";
import { navArtIdFromPath, pageArtIdFromPath, type NavArtId, type PageArtId } from "../page-art";

const wideNav = "(min-width: 50.0625rem)";
const wideNavFallbackSrc =
  "data:image/svg+xml,%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2716%27%20height=%2716%27/%3E";

function artSrc(id: NavArtId, size: number, ext: "webp" | "png"): string {
  return `/icons/${id}-${size}.${ext}`;
}

export function PageHeaderMark({ path }: { readonly path: string }) {
  const id = pageArtIdFromPath(path);
  if (!id) throw new Error(`No page art for ${path}`);
  return (
    <picture>
      <source sizes="48px" srcSet={`${artSrc(id, 48, "webp")} 48w, ${artSrc(id, 96, "webp")} 96w`} type="image/webp" />
      <img
        alt=""
        aria-hidden="true"
        height={48}
        sizes="48px"
        src={artSrc(id, 48, "png")}
        srcSet={`${artSrc(id, 48, "png")} 48w, ${artSrc(id, 96, "png")} 96w`}
        width={48}
      />
    </picture>
  );
}

export function DirectoryArt({ path }: { readonly path: string }) {
  const id = pageArtIdFromPath(path);
  if (!id) throw new Error(`No directory art for ${path}`);
  const sizes = "(min-width: 1024px) 160px, (min-width: 500px) 128px, 96px";
  return (
    <picture>
      <source sizes={sizes} srcSet={`${artSrc(id, 160, "webp")} 160w, ${artSrc(id, 320, "webp")} 320w`} type="image/webp" />
      <img
        alt=""
        aria-hidden="true"
        height={160}
        loading="lazy"
        sizes={sizes}
        src={artSrc(id, 160, "png")}
        srcSet={`${artSrc(id, 160, "png")} 160w, ${artSrc(id, 320, "png")} 320w`}
        width={160}
      />
    </picture>
  );
}

function NavPicture({ id, wideOnly }: { readonly id: NavArtId; readonly wideOnly: boolean }) {
  const webp = `${artSrc(id, 32, "webp")} 2x, ${artSrc(id, 16, "webp")} 1x`;
  const png = `${artSrc(id, 32, "png")} 2x, ${artSrc(id, 16, "png")} 1x`;
  return (
    <span className="site-shell-glyph">
      <picture>
        <source media={wideOnly ? wideNav : undefined} srcSet={webp} type="image/webp" />
        {wideOnly ? <source media={wideNav} srcSet={png} type="image/png" /> : null}
        <img
          alt=""
          aria-hidden="true"
          height={16}
          loading="lazy"
          src={wideOnly ? wideNavFallbackSrc : artSrc(id, 16, "png")}
          srcSet={wideOnly ? undefined : png}
          width={16}
        />
      </picture>
    </span>
  );
}

export function NavArt({ path }: { readonly path: string }) {
  const id = navArtIdFromPath(path);
  if (!id) throw new Error(`No nav art for ${path}`);
  return <NavPicture id={id} wideOnly />;
}

export function MenuArt({ path }: { readonly path: string }) {
  const id = navArtIdFromPath(path);
  if (!id) throw new Error(`No menu art for ${path}`);
  return <NavPicture id={id} wideOnly={false} />;
}
