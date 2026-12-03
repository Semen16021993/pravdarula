import logo from "@/assets/pravdarula-brand.png.asset.json";

export function BrandLogo() {
  return <span role="img" aria-label="Право Руля" className="brand-logo block h-9 shrink-0 bg-heading sm:h-11" style={{ maskImage: `url("${logo.url}")`, WebkitMaskImage: `url("${logo.url}")` }} />;
}