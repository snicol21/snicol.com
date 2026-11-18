import { siteRoutes } from "@snicol/ui/site-routes";
import { FramedPhoto } from "@/components/framed-photo";
import { homePortraits } from "@/content/portraits";
import { siteMetadata } from "@/site-metadata";

export const metadata = siteMetadata.sitePageMetadata("Not found");

const unimpressed = {
  ...homePortraits.gym,
  alt: "Illustration of Spencer in a gym, looking unimpressed",
} as const;

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <div className="not-found-scene">
        <FramedPhoto
          className="not-found-photo"
          photo={unimpressed}
          sizes="(min-width: 40rem) 9rem, 12rem"
        />
        <p className="not-found-line">This page doesn&apos;t exist. I&apos;m as unimpressed as you are.</p>
      </div>
      <p>
        {siteRoutes.map((route) => (
          <a className="snicol-link" href={route.path} key={route.id}>
            {route.label}
          </a>
        ))}
      </p>
    </main>
  );
}
