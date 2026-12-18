// Botão "Como preencher (vídeo)" do formulário do contador.
// Os vídeos ficam no bucket público "tutoriais" do Supabase Storage (sem dado de cliente) e são
// gerados por scripts/video-tutorial. O botão só aparece se o vídeo da combinação existir.
import { useEffect, useState } from "react";
import { PlayCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Qual vídeo serve para os módulos do link: só NF-e, NF-e + NFC-e, ou o completo com capítulos. */
function tutorialVideoName(modules: readonly string[]): string {
  const set = new Set(modules);
  if ([...set].every((m) => m === "nfe")) return "tutorial-nfe.mp4";
  if ([...set].every((m) => m === "nfe" || m === "nfce")) return "tutorial-nfe-nfce.mp4";
  return "tutorial-completo.mp4";
}

function tutorialVideoUrl(modules: readonly string[]): string | null {
  const base = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, "");
  if (!base || base.includes("placeholder")) return null;
  return `${base}/storage/v1/object/public/tutoriais/${tutorialVideoName(modules)}`;
}

export function TutorialVideoButton({
  modules,
  className,
}: {
  modules: readonly string[];
  className?: string;
}) {
  const url = tutorialVideoUrl(modules);
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    fetch(url, { method: "HEAD" })
      .then((r) => !cancelled && setAvailable(r.ok))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url || !available) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className={className}>
        <PlayCircle className="h-3.5 w-3.5" /> Como preencher (vídeo)
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-4xl p-4">
          <DialogHeader>
            <DialogTitle>Como preencher o formulário</DialogTitle>
            <DialogDescription>
              Passo a passo narrado, com legendas. Você pode pausar a qualquer momento.
            </DialogDescription>
          </DialogHeader>
          {open && (
            <video
              src={url}
              controls
              autoPlay
              preload="metadata"
              className="w-full rounded-lg bg-black aspect-video"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
