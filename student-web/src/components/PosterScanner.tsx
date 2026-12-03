import { useEffect, useRef, useState } from "react";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";
import { X } from "lucide-react";
import { href } from "@/lib/api";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

// ZXing (not a lighter JS reader): the posters' codes touch, with orange round corner marks, and only it reads them.
// Its wasm comes from this site, not a CDN.
prepareZXingModule({ overrides: { locateFile: (p: string, prefix: string) => (p.endsWith(".wasm") ? wasmUrl : prefix + p) } });

/** The code in a hunt poster's QR (link.cookedcoke.co/CODE, or a student site's /c/CODE), or null. */
export function posterCode(text: string): string | null {
  let u: URL;
  try { u = new URL(text); } catch { return null; }
  const parts = u.pathname.split("/").filter(Boolean);
  const code = parts[parts.length - 1];
  if (!code || !/^[A-Z0-9]{6,16}$/i.test(code)) return null;
  const linkHost = parts.length === 1;
  const sitePath = parts.length >= 2 && parts[parts.length - 2] === "c";
  return linkHost || sitePath ? code.toUpperCase() : null;
}

/** Scans hunt posters with the camera inside the web page. For phones where the camera app opens the
 *  App Clip but App Clips are blocked (Screen Time): they can still play the whole hunt here. */
export function PosterScanner({ className, label = "Scan a poster here" }: { className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cn(buttonVariants(), className)}>{label}</button>
      {open && <ScannerView onClose={() => setOpen(false)} />}
    </>
  );
}

function ScannerView({ onClose }: { onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [msg, setMsg] = useState("Point the camera at the code on the poster.");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null, timer = 0, done = false, lastWrong = 0;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const tick = async () => {
      if (done) return;
      const v = video.current;
      if (v && ctx && v.readyState >= 2 && v.videoWidth) {
        const scale = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight));
        const w = canvas.width = Math.round(v.videoWidth * scale), h = canvas.height = Math.round(v.videoHeight * scale);
        ctx.drawImage(v, 0, 0, w, h);
        try {
          const found = await readBarcodes(ctx.getImageData(0, 0, w, h), { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 4 });
          if (done) return;
          const texts = found.filter((b) => b.isValid).map((b) => b.text);
          const code = texts.map(posterCode).find(Boolean);
          if (code) {
            done = true;
            setMsg("Got it!");
            stream?.getTracks().forEach((t) => t.stop());
            window.location.href = href(`/c/${encodeURIComponent(code)}`);
            return;
          }
          if (texts.length && Date.now() - lastWrong > 2000) { lastWrong = Date.now(); setMsg("That's not a hunt poster code."); }
        } catch { /* the decoder still loading: try the next frame */ }
      }
      timer = window.setTimeout(tick, 120);
    };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (done) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        timer = window.setTimeout(tick, 0);
      } catch {
        setFailed(true);
        setMsg("The camera didn't open. Allow camera access for this site in Safari (the aA button), then try again.");
      }
    })();
    return () => { done = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label="Scan a poster" className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3">
        <span className="font-display text-[17px] font-bold">Scan a poster</span>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-white/15"><X className="size-5" /></button>
      </div>
      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted autoPlay className="absolute inset-0 size-full object-cover" />
        {!failed && <div aria-hidden className="absolute left-1/2 top-1/2 size-[62vmin] -translate-x-1/2 -translate-y-1/2 rounded-[24px] border-[3px] border-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,.35)]" />}
      </div>
      <p role="status" className="px-6 pt-4 pb-[max(20px,env(safe-area-inset-bottom))] text-center text-[15px]">{msg}</p>
    </div>
  );
}
