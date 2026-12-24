import { Card } from "@snicol/ui/components/ui/card";
import type { CtaBlock, ImageBlock, PageBlock, PageLink, PagePhoto, TextBlock } from "@snicol/content/pages";
import { FramedPhoto } from "@/components/framed-photo";
import { resolveAboutPhoto, type AboutPhoto } from "@/content/about-page";
import { homePortraits } from "@/content/portraits";

const fallbackPhoto: AboutPhoto = homePortraits.family;

function photoFromBlock(photo: PagePhoto): AboutPhoto | undefined {
  return resolveAboutPhoto(photo, fallbackPhoto);
}

function TextCard({ block }: { readonly block: TextBlock }) {
  const hasBody =
    Boolean(block.heading) ||
    Boolean(block.aside) ||
    Boolean(block.subtitle) ||
    Boolean(block.meta) ||
    block.paragraphs.length > 0 ||
    block.bullets.length > 0 ||
    block.entries.length > 0;
  if (!hasBody) return null;
  return (
    <Card className="now-card">
      {block.aside ? <aside className="font-hand home-aside">{block.aside}</aside> : null}
      {block.heading ? <h2>{block.heading}</h2> : null}
      {block.subtitle ? <p>{block.subtitle}</p> : null}
      {block.meta ? <p className="resume-meta">{block.meta}</p> : null}
      {block.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {block.bullets.length > 0 ? (
        <ul>
          {block.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
      {block.entries.map((entry) => (
        <div className="resume-role-block" key={entry.title}>
          <h3 className="resume-role">
            <span className="resume-role-title">{entry.title}</span>, {entry.organization}
          </h3>
          {entry.meta ? <p className="resume-meta">{entry.meta}</p> : null}
          {entry.body ? <p>{entry.body}</p> : null}
        </div>
      ))}
    </Card>
  );
}

function ImageRow({ block }: { readonly block: ImageBlock }) {
  const photos = block.images
    .map((image) => {
      const photo = photoFromBlock(image);
      if (!photo) return undefined;
      return { photo, framed: image.framed, caption: image.caption };
    })
    .filter((item): item is { photo: AboutPhoto; framed: boolean; caption: string | null } => item !== undefined);
  if (photos.length === 0) return null;
  return (
    <div className={photos.length > 1 ? "about-photos" : undefined}>
      {photos.map((item) => (
        <figure key={item.photo.src}>
          <FramedPhoto
            framed={item.framed}
            photo={item.photo}
            sizes={photos.length > 1 ? "(min-width: 40rem) 24rem, calc(100vw - 3rem)" : "(min-width: 70rem) 67rem, calc(100vw - 3rem)"}
          />
          {item.caption ? <figcaption>{item.caption}</figcaption> : null}
        </figure>
      ))}
    </div>
  );
}

function CtaLinks({ links }: { readonly links: readonly PageLink[] }) {
  if (links.length === 0) return null;
  return (
    <p className="resume-contacts">
      {links.map((link, index) => (
        <span key={`${link.href}-${link.label}`}>
          {index > 0 ? " · " : null}
          <a
            className="snicol-link"
            href={link.href}
            {...(link.external ? { rel: "noreferrer", target: "_blank" } : {})}
          >
            {link.label}
          </a>
        </span>
      ))}
    </p>
  );
}

function CtaCard({ block }: { readonly block: CtaBlock }) {
  if (!block.heading && !block.body && block.links.length === 0) return null;
  if (!block.heading && !block.body) return <CtaLinks links={block.links} />;
  return (
    <Card className="now-card">
      {block.heading ? <h2>{block.heading}</h2> : null}
      {block.body ? <p>{block.body}</p> : null}
      <CtaLinks links={block.links} />
    </Card>
  );
}

export function PageBlockView({ block }: { readonly block: PageBlock }) {
  switch (block.kind) {
    case "text":
      return <TextCard block={block} />;
    case "image":
      return <ImageRow block={block} />;
    case "cta":
      return <CtaCard block={block} />;
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

export function PageBlocks({ blocks }: { readonly blocks: readonly PageBlock[] }) {
  if (blocks.length === 0) return null;
  return (
    <>
      {blocks.map((block, index) => (
        <PageBlockView block={block} key={`${block.kind}-${index}`} />
      ))}
    </>
  );
}
