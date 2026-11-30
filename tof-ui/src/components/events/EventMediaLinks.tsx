import { Images, Map } from "lucide-react";
import type { EventItem } from "@/api/events";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Yarışmanın "Fotoğraflar" (dış albüm linki) ve "Haritalar" (PDF) düğmeleri.
 * İkisi de yalnızca varsa görünür; haritalar API'den ancak yarış bittikten sonra gelir.
 */
export function EventMediaLinks({
  event,
  size = "sm",
}: {
  event: Pick<EventItem, "photos_url" | "maps_url">;
  size?: "sm" | "default";
}) {
  if (!event.photos_url && !event.maps_url) return null;
  const cls = cn(buttonVariants({ variant: "outline", size }));
  return (
    <>
      {event.photos_url && (
        <a href={event.photos_url} target="_blank" rel="noopener noreferrer" className={cls}>
          <Images /> Fotoğraflar
        </a>
      )}
      {event.maps_url && (
        <a href={event.maps_url} target="_blank" rel="noopener noreferrer" className={cls}>
          <Map /> Haritalar
        </a>
      )}
    </>
  );
}

export function hasEventMedia(event: Pick<EventItem, "photos_url" | "maps_url">): boolean {
  return !!(event.photos_url || event.maps_url);
}
