import type { Asset } from "../lib/public-contract";

export function AssetImage({ asset, className, eager = false }: { asset: Asset; className?: string; eager?: boolean }) {
  if (!asset.width || !asset.height || !asset.mime.startsWith("image/")) return null;
  const variants = asset.responsive_widths?.map(width => `${asset.url}?width=${width} ${width}w`) ?? [];
  const srcSet = variants.length ? [...variants, `${asset.url} ${asset.width}w`].join(", ") : undefined;
  return <figure className={className}>
    {/* Each request checks publication and consent before returning a derivative. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={asset.url} srcSet={srcSet} sizes={srcSet ? "(max-width: 767px) 95vw, 55vw" : undefined} alt={asset.alt} width={asset.width} height={asset.height} loading={eager ? "eager" : "lazy"} decoding="async" />
    {asset.caption && <figcaption>{asset.caption}</figcaption>}
  </figure>;
}
