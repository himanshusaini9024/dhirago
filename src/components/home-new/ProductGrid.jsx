"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ProductCard from "./ProductCard";
import FramedButton from "./FramedButton";
import { OrnamentHeading } from "./Ornament";
import { josefin } from "./theme";

const TABS = [
  { id: "shirts", label: "Shirts" },
  { id: "bygones", label: "Bygones" },
];

const EASE = [0.22, 1, 0.36, 1];

const gridVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      duration: 0.2,
      ease: EASE,
      when: "beforeChildren",
      staggerChildren: 0.04,
      delayChildren: 0.04,
    },
  },
  leave: {
    opacity: 0,
    transition: {
      duration: 0.22,
      ease: EASE,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.32, ease: EASE },
  },
  leave: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.18, ease: EASE },
  },
};

export default function ProductGrid({
  title,
  products = [],
  shirts = null,
  bygones = [],
  cta,
  bygonesCta,
  priority = false,
}) {
  const shirtProducts = shirts?.length ? shirts : products;
  const [active, setActive] = useState("shirts");

  const visible = useMemo(() => {
    if (active === "bygones") return bygones || [];
    return shirtProducts || [];
  }, [active, bygones, shirtProducts]);

  const activeCta = useMemo(() => {
    if (active === "bygones") {
      return (
        bygonesCta || {
          label: "View all bygones",
          href: "/collections/bygones",
        }
      );
    }
    return cta || { label: "View all shirts", href: "/collections/shirts" };
  }, [active, cta, bygonesCta]);

  if (!shirtProducts.length && !(bygones || []).length) return null;

  return (
    <section className="px-4 py-6 md:px-9 md:py-16">
      <OrnamentHeading className="mb-8 md:mb-10">{title}</OrnamentHeading>

      <div
        className={`${josefin.className} mb-8 flex flex-wrap items-center justify-center gap-2.5 md:mb-10 md:gap-3`}
        role="tablist"
        aria-label="Shop our collection categories"
      >
        {TABS.map((tab) => {
          const isActive = active === tab.id;
          const empty =
            tab.id === "bygones"
              ? !(bygones || []).length
              : !shirtProducts.length;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              disabled={empty}
              onClick={() => {
                if (tab.id !== active) setActive(tab.id);
              }}
              className={`min-w-[7.5rem] border px-5 py-2.5 text-[11px] uppercase tracking-[0.22em] transition-colors duration-500 disabled:cursor-not-allowed disabled:opacity-40 md:min-w-[8.5rem] md:text-[12px] ${
                isActive
                  ? "border-black bg-black text-white"
                  : "border-black/80 bg-transparent text-black hover:bg-black hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="relative min-h-[28rem] md:min-h-[34rem]">
        <AnimatePresence mode="wait">
          <motion.div
            key={active}
            variants={gridVariants}
            initial="hidden"
            animate="show"
            exit="leave"
            className={`grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-8 md:gap-y-12 ${
              visible.length === 3
                ? "lg:mx-auto lg:max-w-[75%] lg:grid-cols-3"
                : "lg:grid-cols-4"
            }`}
          >
            {visible.length ? (
              visible.map((p, i) => (
                <motion.div
                  key={`${active}-${p.id || p.slug || i}`}
                  variants={cardVariants}
                >
                  <ProductCard product={p} priority={priority && i < 4} />
                </motion.div>
              ))
            ) : (
              <motion.p
                variants={cardVariants}
                className="col-span-full py-10 text-center text-sm text-black/50"
              >
                No products in this collection yet.
              </motion.p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {activeCta && (
          <motion.div
            key={activeCta.href}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="mt-12 flex justify-center md:mt-16"
          >
            <FramedButton href={activeCta.href}>{activeCta.label}</FramedButton>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
