import logo from "@/assets/pravdarula-brand.png.asset.json";

export function BrandLogo() {
  return <img src={logo.url} alt="Право Руля" width={743} height={328} className="mb-1 block h-10 w-auto max-w-full object-contain object-left sm:h-11" />;
}