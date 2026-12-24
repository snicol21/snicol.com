import { cn } from "cn";
import { ProjectMotif, projectMotifIds, type ProjectMotifId } from "./project-motifs";

export { projectMotifIds, type ProjectMotifId };

export type MediaFramePhoto = {
  readonly kind: "photo";
  readonly src: string;
  readonly alt: string;
};

export type MediaFrameMotif = {
  readonly kind: "motif";
  readonly motif: ProjectMotifId;
  readonly label: string;
};

export type MediaFrameMedia = MediaFramePhoto | MediaFrameMotif;

export type MediaFrameProps = {
  readonly media: MediaFrameMedia;
  readonly className?: string;
  readonly decorative?: boolean;
};

export function MediaFrame({ media, className, decorative = false }: MediaFrameProps) {
  if (media.kind === "photo") {
    return (
      <div className={cn("media-frame", className)} data-media="photo" data-slot="media-frame">
        <div className="media-frame-clip">
          <img
            alt={media.alt}
            className="media-frame-photo"
            height={400}
            src={media.src}
            width={640}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : media.label}
      className={cn("media-frame", className)}
      data-media="motif"
      data-motif={media.motif}
      data-slot="media-frame"
      role={decorative ? undefined : "img"}
    >
      <div className="media-frame-clip">
        <ProjectMotif id={media.motif} />
      </div>
    </div>
  );
}
