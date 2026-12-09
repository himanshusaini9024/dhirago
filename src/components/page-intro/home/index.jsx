"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

const v = process.env.NEXT_PUBLIC_IMAGE_VERSION || "";
export const FESTIVE_SALE_ENABLED =
  process.env.NEXT_PUBLIC_FESTIVE_SALE_ENABLED === "true";

const festiveSlides = [
  {
    image: `https://images.dhirago.com/ecommerce/Home/bstnew.png?${v}`,
    alt: "sandstone-ombre-classic-shirt",
    href: "/product/sandstone-ombre-classic-shirt",
  },
  {
    image: `https://images.dhirago.com/ecommerce/Home/bts.png?${v}`,
    alt: "Blue ombre kantha detailed shirt",
    href: "/product/blue-ombre-kantha-detailed-shirt",
  },
  {
    image: `https://images.dhirago.com/ecommerce/Home/banner3.webp?${v}`,
    alt: "ecru-dotwork-shirt",
    href: "/product/ecru-dotwork-shirt",
  },
];

const normalSlides = [
  {
    image: `https://images.dhirago.com/ecommerce/Home/bb2.webp?${v}`,
    alt: "midnight-garden-kantha",
    href: "/product/midnight-garden-kantha",
  },
  {
    image: `https://images.dhirago.com/ecommerce/Home/bb3.webp?${v}`,
    alt: "old-trail-kantha-jacket",
    href: "/product/old-trail-kantha-jacket",
  },
  {
    image: `https://images.dhirago.com/ecommerce/Home/bb1-white.webp?${v}`,
    alt: "natural-grey-hand-embroidered-shirt",
    href: "/product/natural-grey-hand-embroidered-shirt",
  },
];

const slides = FESTIVE_SALE_ENABLED ? festiveSlides : normalSlides;

const DURATION = 6000;
const FADE_MS = 900;

function CrossfadeImage({ src, alt, priority = false }) {
  const [displayed, setDisplayed] = useState(src);
  const [incoming, setIncoming] = useState(null);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (src === displayed) return;

    setIncoming(src);
    setFading(false);

    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setFading(true));
    });

    const t = setTimeout(() => {
      setDisplayed(src);
      setIncoming(null);
      setFading(false);
    }, FADE_MS + 50);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [src, displayed]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Image
        src={displayed}
        alt={alt}
        fill
        priority={priority}
        sizes="100vw"
        quality={70}
        className="object-cover object-center"
      />

      {incoming && (
        <Image
          src={incoming}
          alt=""
          fill
          sizes="100vw"
          quality={70}
          className="object-cover object-center"
          style={{
            opacity: fading ? 1 : 0,
            transition: `opacity ${FADE_MS}ms ease-out`,
          }}
        />
      )}
    </div>
  );
}

export default function Hero() {
  const [idx, setIdx] = useState(0);
  const timerRef = useRef(null);

  const restartTimer = () => {
    clearInterval(timerRef.current);

    timerRef.current = setInterval(() => {
      setIdx((c) => (c + 1) % slides.length);
    }, DURATION);
  };

  useEffect(() => {
    restartTimer();

    return () => clearInterval(timerRef.current);
  }, []);

  const select = (i) => {
    if (i === idx) return;

    setIdx(i);
    restartTimer();
  };

  const slide = slides[idx];

  return (
    // Assets are 1800×1200 (3:2). Portrait mobile crop was cutting through the
    // dual-panel seam and looking broken; keep the native ratio on all viewports.
    <section
      className="relative w-full overflow-hidden bg-[#f5f5f5] aspect-[3/2]"
      aria-label="Home banner"
    >
      <Link
        href={slide.href}
        className="absolute inset-0 z-10 block cursor-pointer"
        aria-label={`View ${slide.alt}`}
      >
        <CrossfadeImage src={slide.image} alt={slide.alt} priority={idx === 0} />
      </Link>

      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 md:bottom-8">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to item ${i + 1}`}
            aria-current={i === idx ? "true" : undefined}
            onClick={() => select(i)}
            className={`h-2 w-2 rounded-full transition-all duration-300 ${
              i === idx
                ? "scale-110 bg-white"
                : "bg-white/40 hover:bg-white/70"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
