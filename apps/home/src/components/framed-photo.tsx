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
  framed = false,
  className,
}: {
  readonly photo: FramedPhotoSource;
  readonly sizes: string;
  readonly priority?: boolean;
  readonly framed?: boolean;
  readonly className?: string;
}) {
  const cardClass = ["portrait-card gap-0 overflow-hidden p-0", className].filter(Boolean).join(" ");
  const image = (
    <Image
      alt={photo.alt}
      className={framed ? "portrait-frame-img" : undefined}
      height={photo.height}
      priority={priority}
      sizes={sizes}
      src={photo.src}
      style={framed ? undefined : { display: "block", width: "100%", height: "auto" }}
      width={photo.width}
    />
  );

  return (
    <Card className={cardClass}>
      {framed ? <div className="portrait-frame">{image}</div> : image}
    </Card>
  );
}
