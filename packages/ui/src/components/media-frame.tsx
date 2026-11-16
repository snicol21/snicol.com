import * as React from "react";
import { cn } from "cn";
import { WasatchScene } from "./wasatch-scene";

export type MediaFrameIllustration = {
  readonly kind: "illustration";
};

export type MediaFramePhoto = {
  readonly kind: "photo";
  readonly src: string;
  readonly alt: string;
};

export type MediaFrameMedia = MediaFrameIllustration | MediaFramePhoto;

export type MediaFrameProps = {
  readonly media?: MediaFrameMedia;
  readonly className?: string;
};

const illustrationMedia = { kind: "illustration" } satisfies MediaFrameIllustration;

export function MediaFrame({ media = illustrationMedia, className }: MediaFrameProps) {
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
