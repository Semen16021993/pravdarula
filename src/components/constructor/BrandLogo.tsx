import logoUrl from "@/assets/pravdarula-brand.png";

/**
 * Brand mark painted with the heading colour. The PNG ships inside the build so
 * it resolves on every host, including the Yandex static site.
 */
export function BrandLogo() {
  return <span role="img" aria-label="Право Руля" className="brand-logo block h-9 shrink-0 bg-heading sm:h-11" style={{ maskImage: `url("${logoUrl}")`, WebkitMaskImage: `url("${logoUrl}")` }} />;
}
