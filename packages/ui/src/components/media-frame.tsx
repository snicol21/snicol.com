import * as React from "react";
import { cn } from "cn";
import { ProjectMotif, type ProjectMotifId } from "./project-motifs";
import { WasatchScene } from "./wasatch-scene";

export type { ProjectMotifId };

export type MediaFrameIllustration = {
  readonly kind: "illustration";
};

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

export type MediaFrameMedia = MediaFrameIllustration | MediaFramePhoto | MediaFrameMotif;

export type MediaFrameProps = {
  readonly media?: MediaFrameMedia;
  readonly className?: string;
  readonly decorative?: boolean;
};

const illustrationMedia = { kind: "illustration" } satisfies MediaFrameIllustration;

export function MediaFrame({ media = illustrationMedia, className, decorative = false }: MediaFrameProps) {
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

  if (media.kind === "motif") {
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

  const kind: "illustration" = media.kind;

  return (
    <div
      aria-label="Wasatch mountains"
      className={cn("media-frame", "wasatch-scene", className)}
      data-media={kind}
      data-slot="media-frame"
      role="img"
      tabIndex={0}
    >
      <div className="media-frame-clip">
        <WasatchScene />
      </div>
    </div>
  );
}
