"use client";

import { useId, useRef, useState } from "react";
import type { Asset } from "../lib/public-contract";
import { AssetImage } from "./asset";

export function ProjectGallery({ images }: { images: Asset[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [preview, setPreview] = useState<Asset>();

  return <>
    <div className="exhibition">{images.map(image => <div key={image.url}>
      <AssetImage asset={image} />
      <button className="text-link" type="button" aria-label={`Preview image: ${image.alt}`} onClick={() => {
        setPreview(image);
        dialog.current?.showModal();
      }}>Preview image</button>
    </div>)}</div>
    <dialog className="certificate-dialog gallery-dialog" ref={dialog} aria-labelledby={heading}>
      <form method="dialog"><h2 id={heading}>Project image preview</h2><button className="pill">Close</button></form>
      {preview && <AssetImage asset={preview} eager />}
    </dialog>
  </>;
}
