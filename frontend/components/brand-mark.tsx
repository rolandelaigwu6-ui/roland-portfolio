import type { Asset } from "../lib/public-contract";

export function BrandMark({ asset }: { asset?: Asset | null }) {
  if (!asset?.width || !asset.height) return <>RE<span>.</span></>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="brand-mark-image" alt="" src={asset.url} width={asset.width} height={asset.height} />;
}
