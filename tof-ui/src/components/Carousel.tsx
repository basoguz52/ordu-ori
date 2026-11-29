import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCarousel, type CarouselSlide } from "@/api/carousel";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 5000;
/** Bu kadar pikselden uzun yatay sürükleme bir sonraki/önceki slayta geçer. */
const SWIPE_PX = 40;

function SlideInner({ slide, first }: { slide: CarouselSlide; first: boolean }) {
  return (
    <>
      <img
        src={slide.image_url}
        alt={slide.title ?? ""}
        className="h-full w-full select-none object-cover"
        draggable={false}
        // İlk slayt sayfanın en büyük görseli: hemen ve öncelikli yüklensin.
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : "auto"}
        decoding="async"
      />
      {(slide.title || slide.subtitle) && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/80 via-slate-900/40 to-transparent px-4 pb-7 pt-8 sm:p-8">
          {slide.title && (
            <h2 className="line-clamp-1 text-base font-semibold text-white sm:line-clamp-2 sm:text-2xl">
              {slide.title}
            </h2>
          )}
          {slide.subtitle && (
            // Mobilde (~150px yükseklik) yer yok: alt başlık yalnızca geniş ekranda.
            <p className="mt-1 hidden max-w-2xl text-sm text-white/85 sm:line-clamp-2 sm:text-base">
              {slide.subtitle}
            </p>
          )}
        </div>
      )}
    </>
  );
}

export function Carousel() {
  const { data: slides } = useCarousel();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides?.length ?? 0;

  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  // index taşmasını engelle (slide silinince)
  const clampRef = useRef(index);
  clampRef.current = index;
  useEffect(() => {
    if (count > 0 && clampRef.current >= count) setIndex(0);
  }, [count]);

  useEffect(() => {
    if (paused || count <= 1) return;
    const t = window.setInterval(() => go(index + 1), AUTOPLAY_MS);
    return () => window.clearInterval(t);
  }, [index, paused, count, go]);

  // Sonraki slaytın görselini önceden indir: geçişte boş kare görünmesin.
  useEffect(() => {
    if (!slides || count <= 1) return;
    const img = new Image();
    img.src = slides[(index + 1) % count].image_url;
  }, [slides, index, count]);

  // Parmakla / fareyle kaydırma
  const swipe = useRef<{ x: number; y: number } | null>(null);
  /** Son kaydırmanın zamanı: hemen ardından gelen tıklama bağlantıyı açmasın (fare sürükleme). */
  const swipedAt = useRef(0);
  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    swipe.current = { x: e.clientX, y: e.clientY };
    setPaused(true);
  }
  function onPointerUp(e: PointerEvent) {
    const s = swipe.current;
    swipe.current = null;
    if (e.pointerType !== "mouse") setPaused(false);
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      go(index + (dx < 0 ? 1 : -1));
      swipedAt.current = Date.now();
    }
  }
  if (!slides || count === 0) return null;

  const current = slides[Math.min(index, count - 1)];
  const isFirst = index === 0;

  return (
    <section
      className="group relative aspect-[16/7] w-full touch-pan-y overflow-hidden rounded-2xl border bg-muted"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipe.current = null;
        setPaused(false);
      }}
      // Fare carousel dışında bırakılırsa pointerup buraya gelmez: yarım kalan sürüklemeyi unut
      // (yoksa sonraki tıklama eski başlangıç noktasıyla kaydırma sayılır).
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") swipe.current = null;
      }}
      onClickCapture={(e) => {
        // Dokunmatik kaydırma tıklama üretmez; yalnızca hemen ardından gelen tıklamayı yut.
        if (Date.now() - swipedAt.current < 250) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      aria-roledescription="carousel"
    >
      {current.link_url ? (
        <a
          href={current.link_url}
          className="absolute inset-0"
          aria-label={current.title ?? "Slide"}
          draggable={false}
        >
          <SlideInner slide={current} first={isFirst} />
        </a>
      ) : (
        <SlideInner slide={current} first={isFirst} />
      )}

      {count > 1 && (
        <>
          {/* Dokunmatik ekranda (hover yok) oklar hep görünür; farede üzerine gelince. */}
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Önceki"
            className="absolute left-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-slate-800 shadow transition-opacity hover:bg-white focus-visible:opacity-100 sm:left-3 sm:size-9 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Sonraki"
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-slate-800 shadow transition-opacity hover:bg-white focus-visible:opacity-100 sm:right-3 sm:size-9 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
          >
            <ChevronRight className="size-5" />
          </button>

          <div className="absolute inset-x-0 bottom-0.5 flex justify-center sm:bottom-1.5">
            {slides.map((s, i) => (
              // Görünen nokta küçük, dokunma alanı 24px+.
              <button
                key={s.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`${i + 1}. görsele git`}
                aria-current={i === index}
                className="grid h-6 min-w-6 place-items-center px-1"
              >
                <span
                  className={cn(
                    "block size-2 rounded-full bg-white/60 shadow transition-all",
                    i === index && "w-5 bg-white",
                  )}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
