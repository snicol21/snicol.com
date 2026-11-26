import { Image } from "@/components/site-image";
import { visibleDirectoryGroups, type SiteMenuItem } from "@snicol/ui/site-routes";

/**
 * Glyph and lamp from apps/home/public/favicon.svg.
 * The tile rect is omitted: a 64px circle clips its corners.
 */
const faviconGlyph =
  "M27.01 52Q23.27 52 20.27 51.28Q17.28 50.55 15.13 49.09Q12.99 47.62 11.8 45.39Q10.6 43.17 10.42 40.22L17.77 37.86Q17.85 40.46 19.07 42.19Q20.29 43.92 22.49 44.76Q24.69 45.6 27.46 45.6Q30.11 45.6 31.92 44.94Q33.73 44.28 34.65 43.2Q35.57 42.12 35.57 40.82Q35.57 39.33 34.4 38.4Q33.23 37.46 31.23 36.83Q29.24 36.2 26.64 35.62Q23.78 34.95 21.02 34.15Q18.26 33.36 16.02 32.07Q13.78 30.79 12.45 28.75Q11.12 26.71 11.12 23.6Q11.12 20.08 12.9 17.49Q14.69 14.91 18.11 13.45Q21.53 12 26.43 12Q31.28 12 34.76 13.42Q38.25 14.84 40.17 17.43Q42.1 20.02 42.25 23.5L34.72 25.64Q34.72 23.85 34.12 22.49Q33.53 21.14 32.47 20.24Q31.4 19.35 29.86 18.89Q28.32 18.43 26.37 18.43Q24.07 18.43 22.42 19.02Q20.77 19.61 19.9 20.6Q19.03 21.58 19.03 22.89Q19.03 24.51 20.35 25.52Q21.66 26.52 23.85 27.16Q26.04 27.81 28.65 28.41Q31.16 28.94 33.77 29.71Q36.37 30.48 38.61 31.73Q40.86 32.99 42.22 35.11Q43.58 37.23 43.58 40.46Q43.58 43.94 41.73 46.54Q39.89 49.14 36.19 50.57Q32.49 52 27.01 52Z";

type DirectoryPhoto = {
  readonly src: string;
  readonly crop: "center" | "about";
  readonly unoptimized: boolean;
};

function directoryPhoto(path: string): DirectoryPhoto | undefined {
  switch (path) {
    case "/about":
      return { src: "/spencer_family_cartoon.jpg", crop: "about", unoptimized: false };
    case "/now":
      return { src: "/spencer_cardshow_cartoon.jpg", crop: "center", unoptimized: false };
    case "/resume":
      return { src: "/spencer_desk_cartoon.jpg", crop: "center", unoptimized: false };
    case "/portfolio":
      return { src: "/portfolio/spencer_suit_cartoon.jpg", crop: "center", unoptimized: true };
    default:
      return undefined;
  }
}

function directoryDescription(path: string): string | undefined {
  switch (path) {
    case "/about":
      return "Work, education, volunteering, and how to reach me.";
    case "/now":
      return "A short list of what has my attention right now.";
    case "/resume":
      return "Principal Platform Engineer, Salt Lake City, Utah";
    case "/portfolio":
      return "Six pieces, shaped around people, not process.";
    case "/design":
      return "Tokens, type scale, motion, and component states for @snicol/ui.";
    case "/notes":
      return "Private notes, with pins and tags.";
    case "/journal":
      return "Private journal, grouped by date.";
    case "/cms":
      return "Edit blog posts in Payload.";
    default:
      return undefined;
  }
}

function DirectoryMark({ path }: { readonly path: string }) {
  const photo = directoryPhoto(path);
  if (!photo) {
    return (
      <span aria-hidden="true" className="directory-mark" data-fallback="true">
        <svg viewBox="0 0 64 64">
          <path className="directory-mark-glyph" d={faviconGlyph} />
          <circle className="directory-mark-lamp" cx="52" cy="13" r="5" />
        </svg>
      </span>
    );
  }

  return (
    <span aria-hidden="true" className="directory-mark" data-crop={photo.crop}>
      <Image
        alt=""
        height={64}
        sizes="64px"
        src={photo.src}
        unoptimized={photo.unoptimized}
        width={64}
      />
    </span>
  );
}

function DirectoryLink({ item }: { readonly item: Exclude<SiteMenuItem, { readonly kind: "sign-out" }> }) {
  const labelId = `home-directory-${item.id}-label`;
  const hintId = `home-directory-${item.id}-hint`;
  const description = directoryDescription(item.path);

  return (
    <a aria-describedby={description ? hintId : undefined} aria-labelledby={labelId} className="directory-link snicol-lift snicol-press" href={item.path}>
      <DirectoryMark path={item.path} />
      <span className="directory-copy">
        <span className="directory-label" id={labelId}>
          {item.label}
        </span>
        {description ? (
          <span className="directory-hint" id={hintId}>
            {description}
          </span>
        ) : null}
      </span>
    </a>
  );
}

export function HomeDirectory({ signedIn }: { readonly signedIn: boolean }) {
  const groups = visibleDirectoryGroups(signedIn);

  return (
    <div className="directory">
      {groups.map((group) => {
        const headingId = `home-directory-${group.id}`;
        return (
          <div key={group.id} aria-labelledby={headingId} className="directory-group" role="group">
            <p className="directory-heading" id={headingId}>
              {group.label}
            </p>
            <ul>
              {group.items.map((item) => {
                if (item.kind === "sign-out") return null;
                return (
                  <li key={item.id}>
                    <DirectoryLink item={item} />
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
