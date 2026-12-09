import Link from "next/link";
import Reveal from "./Reveal";

export default function IntroStatement() {
  return (
    <section
      className="bordered-section section-spacing bg-white"
      aria-label="Collection introduction"
    >
      <div className="mx-auto max-w-[1300px] px-6 py-12 md:px-8 md:py-16">
          <div className="font-futura prose-intro text-start font-futura text-[13px] leading-[1.7] tracking-[0.02em] text-[#555555] md:text-[19px] md:leading-[1.75]">
            <p className="m-0">A life in details.</p>
            <p className="m-0 mt-[1.15em]">
            There is a certain comfort in the things we come back to. A handwritten note, the sound of rain, a small imperfection we have grown to love. 
            </p>
            <p className="m-0 mt-[1.15em]">
             Over time, everyday details become part of our memories, lending a quiet beauty to the moments we once passed through without a thought.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href="/collections/shirts"
                className="intro-link font-futura text-[12px] uppercase tracking-[0.18em] text-[#111111] md:text-[13px]"
              >
                Shop
              </Link>
              <Link
                href="/about"
                className="intro-link font-futura text-[12px] uppercase tracking-[0.18em] text-[#111111] md:text-[13px]"
              >
                About
              </Link>
            </div>
          </div>
      </div>
    </section>
  );
}
