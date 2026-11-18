import { Card } from "@snicol/ui/components/ui/card";
import { Image } from "@/components/site-image";

type FramedPhotoSource = {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

export function FramedPhoto({
  photo,
  sizes,
  priority = false,
  className,
}: {
  readonly photo: FramedPhotoSource;
  readonly sizes: string;
  readonly priority?: boolean;
  readonly className?: string;
}) {
  return (
    <Card className={className ? `portrait-card gap-0 overflow-hidden p-0 ${className}` : "portrait-card gap-0 overflow-hidden p-0"}>
      <Image
        alt={photo.alt}
        height={photo.height}
        priority={priority}
        sizes={sizes}
        src={photo.src}
        style={{ display: "block", width: "100%", height: "auto" }}
        width={photo.width}
      />
    </Card>
  );
}
