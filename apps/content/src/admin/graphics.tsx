import { siteOrigin } from "@snicol/ui/site-title";
import { WordmarkLink } from "../../../../packages/ui/src/components/wordmark";

export function CmsLogo() {
  return (
    <div className="snicol-cms-logo">
      <WordmarkLink className="site-shell-wordmark" />
    </div>
  );
}

export function CmsIcon() {
  return (
    // The admin header slot is an img, and the content app does not serve this file.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="snicol-cms-icon"
      src={`${siteOrigin}/favicon.svg`}
      width={18}
      height={18}
      alt="CMS dashboard"
    />
  );
}
