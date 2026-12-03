"use client";

import { useRef } from "react";
import { AssetImage } from "./asset";
import type { Asset } from "../lib/public-contract";

export function Certificate({ asset }: { asset: Asset }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return <><button className="pill" onClick={() => dialog.current?.showModal()}>View certificate</button>
    <dialog className="certificate-dialog" ref={dialog} aria-labelledby="certificate-title">
      <form method="dialog"><h2 id="certificate-title">Certificate</h2><button className="pill">Close</button></form>
      {asset.mime === "application/pdf" ? <a className="text-link" href={asset.url} download>Download certificate PDF</a> : <AssetImage asset={asset} />}
    </dialog>
  </>;
}
