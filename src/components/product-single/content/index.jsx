"use client";

import { some } from "lodash";
import { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import { addProduct } from "../../../store/reducers/cart";
import { openCartDrawer } from "../../../lib/cartDrawer";
import { toggleFavProduct } from "../../../store/reducers/user";
import productsColors from "../../../utils/data/products-colors";
import { isOneSize, isOutOfStock, isSizeInStock, sizeOptions } from "../../../utils/stock";
import MensSizeChart from "../MensSizeChart";
import { fbEvent, newEventId } from "../../../lib/facebookPixel";
import { sendMetaEvent } from "../../../lib/meta";
import { pushGaEcommerce } from "../../../lib/gaEcommerce";
import { metaContentId } from "../../../lib/metaContentId";
import { FIRST_ORDER_DISCOUNT_ENABLED } from "../../../lib/firstOrderDiscount";
import { resolveProductPrice } from "../../../lib/festiveSale";
import {
  BYGONES_LIMIT_MESSAGE,
  getBygonesAddBlockReason,
  isBygonesProduct,
} from "../../../lib/bygones";
import { toast } from "react-hot-toast";
const F = "'Josefin Sans', sans-serif";

function useIsMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const check = () => setM(window.innerWidth < 900);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  return m;
}
const BORDER = "0.5px solid #dedad2";

function isIndigoJacket(product = {}) {
  const haystack = [
    product?.name,
    product?.slug,
    product?.color,
    product?.colors,
  ]
    .map((value) => String(value || "").toLowerCase())
    .join(" ");
  const isJacket = isBygonesProduct(product) || haystack.includes("jacket");
  return isJacket && haystack.includes("indigo");
}

const SectionLabel = ({ children }) => (
  <p
    style={{
      margin: 0,
      fontSize: "11.5px",
      letterSpacing: "0.26em",
      textTransform: "uppercase",
      color: "#111111",
      fontFamily: F,
      fontWeight: 400,
    }}
  >
    {children}
  </p>
);

const HR = () => (
  <div style={{ width: "100%", height: "0.5px", background: "#dedad2" }} />
);

// ── Accordion with single-open control ───────────────────────────────────────
function AccordionRow({ title, children, isOpen, onToggle }) {
  return (
    <>
      <HR />
      <button
        onClick={onToggle}
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "13px 0",
          background: "none",
          border: "none",
          cursor: "pointer",
          textAlign: "left",
          fontFamily: F,
        }}
      >
        <span
          style={{
            fontSize: "10px",
            fontWeight: 400,
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            color: "#1a1a1a",
            fontFamily: F,
          }}
        >
          {title}
        </span>
        <motion.span
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ duration: 0.16 }}
          style={{ fontSize: "16px", color: "#c0bbb3", lineHeight: 1 }}
        >
          +
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            style={{ overflow: "hidden" }}
          >
            <div style={{ paddingBottom: "18px" }}>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default function Content({ product }) {
  const {
    selling: sellingPrice,
    mrp: basePrice,
    discount: discountPercent,
  } = resolveProductPrice(product);

  useEffect(() => {
    const amount = Number(sellingPrice) > 0 ? Number(sellingPrice) : Number(basePrice);
    if (!(amount > 0)) return;

    const eventID = newEventId("view");
    const contentId = metaContentId(product);
    const value = Math.round(amount * 100) / 100;
    const data = {
      content_ids: contentId ? [contentId] : [],
      content_name: product.name,
      content_type: "product",
      value,
      currency: "INR",
      contents: contentId
        ? [{ id: contentId, quantity: 1, item_price: value }]
        : [],
    };
    fbEvent("ViewContent", data, eventID);
    sendMetaEvent({ event_name: "ViewContent", event_id: eventID, custom_data: data });

    pushGaEcommerce("view_item", {
      currency: "INR",
      value: sellingPrice,
      items: [
        {
          product_id: product.id,
          name: product.name,
          category: product.category || "shirts",
          price: sellingPrice,
          quantity: 1,
        },
      ],
    });
  }, []);

  const dispatch = useDispatch();
  const isMobile = useIsMobile();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const [openSizeChart, setOpenSizeChart] = useState(false);
  const [itemSize, setItemSize] = useState("");
  const [sizeError, setSizeError] = useState("");
  const [color, setColor] = useState("");
  const [priceTipOpen, setPriceTipOpen] = useState(false);
  // single open accordion: null | "care" | "shipment" | "returns"
  const [openAccordion, setOpenAccordion] = useState("details");
  const firstOrderOff = Math.round((sellingPrice * 10) / 100);
  const firstOrderTotal = Math.max(0, sellingPrice - firstOrderOff);

  const formatINR = (value) =>
    `₹ ${Number(value || 0).toLocaleString("en-IN")}`;

  useEffect(() => {
    if (!priceTipOpen) return;
    const close = (e) => {
      if (e.target?.closest?.("[data-price-tip]")) return;
      setPriceTipOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [priceTipOpen]);

  const toggleAccordion = (key) =>
    setOpenAccordion((prev) => (prev === key ? null : key));

  const sizeList = useMemo(() => sizeOptions(product.sizeStock), [product.sizeStock]);
  const oneSize = isOneSize(product.sizeStock);
  const soldOut = isOutOfStock(product);

  const variants = useMemo(() => {
    // Prefer explicit variants from API when present
    if (Array.isArray(product.variants) && product.variants.length) {
      return product.variants
        .map((v) => ({
          color: String(v.color || product.colors || "default")
            .trim()
            .toLowerCase(),
          size: String(v.size || "")
            .trim()
            .toLowerCase(),
          price: v.price ?? product.price,
          stock: v.stock ?? product.quantityAvailable,
        }))
        .filter((v) => v.size);
    }

    const sizes = String(product.sizes || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const colors = String(product.colors || "default")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    return colors.flatMap((c) =>
      sizes.map((s) => ({
        color: c.toLowerCase(),
        size: s.toLowerCase(),
        price: product.price,
        stock: product.quantityAvailable,
      })),
    );
  }, [product]);

  const availableSize = useMemo(
    () => [...new Set(variants.map((v) => v.size).filter(Boolean))],
    [variants],
  );

  const availableColors = [...new Set(variants.map((v) => v.color))];
  useEffect(() => {
    if (variants.length) setColor(variants[0].color);
  }, [variants]);

  const favProducts = useSelector((s) => s.user?.favProducts || []);
  const isFav = some(favProducts, (id) => id === product.id);

  const measurements = useMemo(() => {
    try {
      if (!product?.measurements) return null;
      return typeof product.measurements === "object"
        ? product.measurements
        : JSON.parse(product.measurements);
    } catch {
      return null;
    }
  }, [product]);

  const sizeGuide = useMemo(() => {
    return product?.size_guide || measurements || null;
  }, [product, measurements]);

  const isBygones = useMemo(() => isBygonesProduct(product), [product]);
  const showIndigoBleedNote = useMemo(() => isIndigoJacket(product), [product]);
  const cartItems = useSelector((s) => s.cart?.cartItems || []);

  const hasSizeGuide = useMemo(() => {
    const dims = sizeGuide?.dimensions;
    return Array.isArray(dims) && dims.some((d) => (d?.name || "").trim());
  }, [sizeGuide]);

  // Size guide columns: only this product's available sizes (e.g. Bygones M only).
  const sizeGuideProductSizes = useMemo(() => {
    if (availableSize.length) return availableSize.map((s) => String(s).toUpperCase()).join(",");
    return product?.sizes || product?.size || "";
  }, [availableSize, product?.sizes, product?.size]);

  // Bygones: auto-select first in-stock size for add to cart
  useEffect(() => {
    if (!isBygones || itemSize) return;
    const first = sizeList.find((s) => s.inStock);
    if (first) setItemSize(first.label.toLowerCase());
  }, [isBygones, itemSize, sizeList]);

  const addToCart = async () => {
    if (soldOut) return;
    if (!oneSize && !itemSize) {
      setSizeError("Please select your size");
      return;
    }
    if (!isSizeInStock(product.sizeStock, itemSize)) {
      setSizeError("This size is out of stock");
      return;
    }
    setSizeError("");

    const cartProduct = {
      id: product.id,
      name: product.name,
      sku: product.sku,
      thumb: product.images?.[0] || "",
      price: sellingPrice,
      mrp: basePrice,
      originalPrice: basePrice,
      special_price: sellingPrice,
      currentPrice: sellingPrice,
      discount: discountPercent,
      slug: product.slug,
      category: product.category || null,
      color: color.toLowerCase(),
      size: itemSize.toLowerCase(),
    };

    const bygonesBlock = getBygonesAddBlockReason(cartItems, cartProduct, 1);
    if (bygonesBlock) {
      toast.error(bygonesBlock);
      openCartDrawer();
      return;
    }

    const eventID = newEventId("atc");
    const contentId = metaContentId(product);
    const atcValue = Math.round(Number(sellingPrice) * 100) / 100;
    if (!(atcValue > 0)) return;
    const metaData = {
      content_ids: contentId ? [contentId] : [],
      content_name: product.name,
      content_type: "product",
      value: atcValue,
      currency: "INR",
      contents: contentId
        ? [
            {
              id: contentId,
              quantity: 1,
              item_price: atcValue,
            },
          ]
        : [],
    };
    fbEvent("AddToCart", metaData, eventID);
    sendMetaEvent({ event_name: "AddToCart", event_id: eventID, custom_data: metaData });

    pushGaEcommerce("add_to_cart", {
      currency: "INR",
      value: sellingPrice,
      items: [
        {
          product_id: product.id,
          name: product.name,
          category: product.category || "shirts",
          size: itemSize,
          price: sellingPrice,
          quantity: 1,
        },
      ],
    });
    dispatch(
      addProduct({
        count: 1,
        product: cartProduct,
      }),
    );
    openCartDrawer();
  };

  const prose = {
    fontSize: "14px",
    lineHeight: "1.7",
    color: "#555",
    fontWeight: 400,
    fontFamily: F,
  };

  const CareSection = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: "11px" }}>
      {[
        {
          label: "Do not bleach",
          icon: (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden
            >
              <path
                d="M8 4h8l-1.5 4H9.5L8 4z"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M7 9h10l-1.2 9.2a2 2 0 0 1-2 1.8h-3.6a2 2 0 0 1-2-1.8L7 9z"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path
                d="M5 5l14 14"
                stroke="#555"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          ),
        },
        {
          label: "Iron or steam with warm heat",
          icon: (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden
            >
              <path
                d="M4 14h13a4 4 0 0 0 0-8H9"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M4 14v2a2 2 0 0 0 2 2h10"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M8 18v2M12 18v2M16 18v2"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          ),
        },
        {
          label: "Separately hand wash",
          icon: (
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden
            >
              <path
                d="M8 11c0-2 1.5-3.5 3.5-3.5S15 9 15 11v1"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <path
                d="M7 12h9.5a2.5 2.5 0 0 1 0 5H9a3 3 0 0 1-3-3v-1.2A1.8 1.8 0 0 1 7.8 11"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 7.5V5.8M12 7V5M15 7.5V6"
                stroke="#555"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          ),
        },
      ].map((item, i) => (
        <div
          key={i}
          style={{ display: "flex", alignItems: "center", gap: "10px" }}
        >
          <div
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "50%",
              flexShrink: 0,
              background: "#f4f1ea",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {item.icon}
          </div>
          <span style={prose}>{item.label}</span>
        </div>
      ))}
      {product?.name === "Deep Indigo embroidered neckline shirt" && (
        <div style={{ borderTop: BORDER, paddingTop: "10px" }}>
          <p style={prose}>
            Colour bleeding is normal in naturally dyed garments in the initial
            washes after which the colours stabilise. The fading and bleeding of
            the natural dyes result in graceful fades with the passage of time.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      <section style={{ width: "100%", fontFamily: F }}>
        {/* NAME */}
        <h1
          style={{
            fontSize: isMobile ? "14px" : "15px",
            fontWeight: 400,
            textTransform: "uppercase",
            color: "#111",
            textAlign: isMobile ? "center" : "justify",
            lineHeight: 1.45,
            margin: "0 0 4px",
            fontFamily: F,
          }}
        >
          {product.name}
        </h1>

        {/* SKU */}
        {product.sku && (
          <p
            className="!mt-3 uppercase"
            style={{
              fontSize: "13.3px",
              color: "#rgb(28,28,28)",
              fontWeight: 450,
              textTransform: "uppercase",
              textAlign: isMobile ? "center" : "justify",
              margin: "0 0 10px",
              fontFamily: F,
            }}
          >
            SKU: {product.sku}
          </p>
        )}

        {/* PRICE */}
        <div
          className="lg:!mt-6 mt-4"
          style={{
            display: "flex",
            alignItems: "baseline",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: FIRST_ORDER_DISCOUNT_ENABLED ? "10px" : "18px",
            justifyContent: isMobile ? "center" : "flex-start",
          }}
        >
          <span
            style={{
              fontSize: isMobile ? "19px" : "22px",
              color: "rgb(28,28,28)",
              letterSpacing: "0.01em",
              fontWeight: 500,
              fontFamily: F,
            }}
          >
            ₹ {Math.round(sellingPrice).toLocaleString("en-IN")}
          </span>
          {basePrice > sellingPrice && (
            <>
              <span
                style={{
                  fontSize: isMobile ? "14px" : "15px",
                  color: "rgb(28,28,28,0.45)",
                  textDecoration: "line-through",
                  fontFamily: F,
                }}
              >
                MRP ₹ {Math.round(basePrice).toLocaleString("en-IN")}
              </span>
              {discountPercent > 0 && (
                <span
                  style={{
                    fontSize: isMobile ? "12px" : "13px",
                    color: "#1f8a4c",
                    fontFamily: F,
                    fontWeight: 500,
                  }}
                >
                  {Math.round(discountPercent)}% Off
                </span>
              )}
            </>
          )}
        </div>
        {FIRST_ORDER_DISCOUNT_ENABLED && (
          <div
            data-price-tip
            className="relative flex items-center justify-center md:justify-start gap-1.5 py-3 md:py-0 pt-1 md:pt-0 mb-2"
            onMouseLeave={() => !isMobile && setPriceTipOpen(false)}
          >
            <p className="text-[10px] uppercase md:text-sm text-[#333] font-medium m-0">
              Flat 10% Off On your First order
            </p>
            <button
              type="button"
              aria-label="View first order price breakdown"
              aria-expanded={priceTipOpen}
              onMouseEnter={() => setPriceTipOpen(true)}
              onFocus={() => setPriceTipOpen(true)}
              onBlur={() => setPriceTipOpen(false)}
              onClick={(e) => {
                e.preventDefault();
                setPriceTipOpen((v) => !v);
              }}
              className="inline-flex items-center justify-center shrink-0 w-[16px] h-[16px] md:w-[20px] md:h-[18px] rounded-full border border-solid text-[#666] text-[10px] md:text-[13px] leading-none font-medium hover:border-[#333] hover:text-[#333] transition-colors bg-white"
              style={{ fontFamily: F }}
            >
              i
            </button>

            {priceTipOpen && (
              <div
                role="tooltip"
                className="absolute z-30 left-1/2 md:left-0 -translate-x-1/2 md:translate-x-0 top-full mt-2 w-[240px] bg-white border border-[#e5e5e5] shadow-[0_8px_24px_rgba(0,0,0,0.12)] p-3.5 text-left"
                onMouseEnter={() => setPriceTipOpen(true)}
              >
                <p
                  className="m-0 mb-2.5 text-[11px] tracking-[0.14em] uppercase text-[#888]"
                  style={{ fontFamily: F }}
                >
                  Price breakdown
                </p>
                <div
                  className="flex justify-between gap-3 text-[13px] text-[#333] mb-1.5"
                  style={{ fontFamily: F }}
                >
                  <span>Product price</span>
                  <span>{formatINR(sellingPrice)}</span>
                </div>
                <div
                  className="flex justify-between gap-3 text-[13px] text-[#1f8a4c] mb-2.5"
                  style={{ fontFamily: F }}
                >
                  <span>First order 10% off</span>
                  <span>-{formatINR(firstOrderOff)}</span>
                </div>
                <div className="border-t border-[#eee] pt-2.5 flex justify-between gap-3 items-baseline">
                  <span
                    className="text-[13px] font-semibold text-[#1a1a1a]"
                    style={{ fontFamily: F }}
                  >
                    Total
                  </span>
                  <span
                    className="text-[15px] font-semibold text-[#1a1a1a]"
                    style={{ fontFamily: F }}
                  >
                    {formatINR(firstOrderTotal)}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
        {/* COLOUR */}
        {availableColors.length > 1 && (
          <div style={{ marginBottom: "16px" }}>
            <SectionLabel>
              Colour —{" "}
              <span style={{ textTransform: "capitalize", color: "#666" }}>
                {color}
              </span>
            </SectionLabel>
            <div style={{ display: "flex", gap: "7px", marginTop: "7px" }}>
              {availableColors.map((val, i) => {
                const obj = productsColors.find(
                  (c) => c.label.toLowerCase() === val,
                );
                if (!obj) return null;
                return (
                  <button
                    key={i}
                    onClick={() => setColor(val)}
                    aria-label={val}
                    style={{
                      width: "19px",
                      height: "19px",
                      borderRadius: "50%",
                      background: obj.color,
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                      boxShadow:
                        color === val
                          ? "0 0 0 1.5px #fff, 0 0 0 2.5px #333"
                          : "0 0 0 1px rgba(0,0,0,0.12)",
                      transition: "box-shadow 0.18s",
                    }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* SIZE */}
        {!oneSize && (
        <div className="lg:!mt-8" style={{ marginBottom: "12px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "7px",
            }}
          >
            <SectionLabel>Size:</SectionLabel>
            {hasSizeGuide && (
              <button
                onClick={() => setOpenSizeChart(true)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                  fontSize: "13.5px",
                  color: "#666",
                  textDecoration: "underline",
                  textUnderlineOffset: "3px",
                  fontFamily: F,
                }}
              >
                View Size Guide
              </button>
            )}
          </div>

          {isBygones ? (
            <div className="flex flex-wrap gap-2">
              {sizeList.map((type) => {
                const value = String(type.label || "").toLowerCase();
                const selected = itemSize === value;
                return (
                  <button
                    key={type.id}
                    type="button"
                    disabled={!type.inStock}
                    title={type.inStock ? undefined : "Out of stock"}
                    onClick={() => {
                      setItemSize(value);
                      setSizeError("");
                    }}
                    aria-pressed={selected}
                    className={`min-w-[44px] rounded-full px-4 py-2 text-[13px] tracking-[0.08em] transition-colors disabled:cursor-not-allowed disabled:line-through disabled:opacity-30 ${
                      selected
                        ? "bg-black text-white"
                        : "border border-[#d5d0c8] bg-white text-[#111] hover:border-black"
                    }`}
                    style={{ fontFamily: F }}
                  >
                    {type.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <div style={{ position: "relative" }}>
              <select
                value={itemSize}
                onChange={(e) => {
                  setItemSize(e.target.value);
                  setSizeError("");
                }}
                style={{
                  width: "100%",
                  height: "40px",
                  border: sizeError ? "1px solid #c0392b" : "1px solid #d5d0c8",
                  padding: "0 32px 0 10px",
                  fontSize: "13px",
                  color: "#111",
                  fontFamily: F,
                  fontWeight: 300,
                  background: "#fff",
                  appearance: "none",
                  WebkitAppearance: "none",
                  cursor: "pointer",
                  outline: "none",
                  letterSpacing: "0.06em",
                  borderRadius: 0,
                }}
              >
                <option value="">Select Size</option>
                {sizeList.map((type) => (
                  <option
                    key={type.id}
                    value={type.label.toLowerCase()}
                    disabled={!type.inStock}
                  >
                    {type.label}
                    {!type.inStock ? " — Out of stock" : ""}
                  </option>
                ))}
              </select>
              <div
                style={{
                  position: "absolute",
                  right: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  pointerEvents: "none",
                  fontSize: "10px",
                  color: "#999",
                }}
              >
                ▾
              </div>
            </div>
          )}
          {sizeError && (
            <p
              style={{
                fontSize: "9.5px",
                color: "#c0392b",
                margin: "5px 0 0",
                fontFamily: F,
              }}
            >
              {sizeError}
            </p>
          )}
        </div>
        )}

        <br />
        <br />

        {/* ADD TO CART */}
        <button
          onClick={addToCart}
          disabled={soldOut}
          style={{
            width: "100%",
            height: isMobile ? "50px" : "46px",
            background: soldOut ? "#bdb8b0" : "#1a1a1a",
            color: "#fff",
            border: "none",
            fontSize: "11px",
            letterSpacing: "0.32em",
            textTransform: "uppercase",
            cursor: soldOut ? "not-allowed" : "pointer",
            fontFamily: F,
            fontWeight: 600,
            marginBottom: "7px",
            transition: "background 0.18s",
          }}
          onMouseEnter={(e) => {
            if (!soldOut) e.currentTarget.style.background = "#333";
          }}
          onMouseLeave={(e) => {
            if (!soldOut) e.currentTarget.style.background = "#1a1a1a";
          }}
        >
          {soldOut ? "Out of stock" : "Add to Cart"}
        </button>

        <br />
        <br />

        {/* MEET THE MAKERS */}
        {/* <button
          style={{
            width: "100%",
            height: isMobile ? "46px" : "42px",
            background: "transparent",
            color: "#1a1a1a",
            border: "1px solid #d5d0c8",
            fontSize: "11px",
            letterSpacing: "0.32em",
            textTransform: "uppercase",
            cursor: "pointer",
            fontFamily: F,
            fontWeight: 400,
            marginBottom: "23px",
            transition: "border-color 0.18s",
            borderRadius: 0,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#555")}
          onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#d5d0c8")}
        >
          Meet the Makers
        </button> */}

        {/* <div style={{ textAlign: "center", marginBottom: "18px" }}>
          <p
            style={{
              fontSize: "17.5px",
              color: "#111",
              margin: "0 0 7px",
              fontFamily: F,
              letterSpacing: "0.03em",
            }}
          >
            Meticulously Crafted By Artisans
          </p>
          <p
            style={{
              fontSize: "17.5px",
              color: "#c0bbb3",
              margin: 0,
              fontFamily: F,
              fontWeight: 350,
            }}
          >
            Know More About Them On The Link Above
          </p>
        </div> */}

        {/* ACCORDIONS — single open at a time */}
        <AccordionRow
          title="Product Details"
          isOpen={openAccordion === "details"}
          onToggle={() => toggleAccordion("details")}
        >
          <div
            className="product-desc-rich [&_p]:mb-3 [&_strong]:font-semibold [&_strong]:text-[#111111] [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-3 [&_li]:mb-1.5 [&_li]:leading-[1.8]"
            style={{
              fontSize: "14.3px",
              lineHeight: "1.9",
              color: "#111111",
              fontWeight: 400,
              fontFamily: F,
            }}
            dangerouslySetInnerHTML={{
              __html: product?.description || "No description available.",
            }}
          />
              {!isBygones && (

          <div style={{ paddingTop: "10px" }}>
            <p style={prose}>
              NOTE:
              <br />
            
              -Garment fabric colour(s) may vary slightly due to photographic
              lighting sources or your screen settings.
            </p>
          </div>
              )}
        </AccordionRow>
              {isBygones && (

        <AccordionRow  title="Note"
          isOpen={openAccordion === "note"}
          onToggle={() => toggleAccordion("note")}>

<div style={{ paddingTop: "10px" }}>
            <p style={prose}>
              
              <span className="font-medium">
                -One of a kind- Each jacket in BYGONES is made from vintage
                Kantha fabric and only one piece of each design is available
                <br />
                -Garment fabric colour(s) may vary slightly due to photographic
                lighting sources or your screen settings.
                {showIndigoBleedNote && (
                  <>
                    <br />
                    -Slight colour bleeding is a natural characteristic of
                    indigo-dyed fabrics.
                  </>
                )}
              </span>
            </p>
          </div>
        </AccordionRow>
              )}

        <AccordionRow
          title="Wash Care"
          isOpen={openAccordion === "care"}
          onToggle={() => toggleAccordion("care")}
        >
          <CareSection />
        </AccordionRow>

        <AccordionRow
          title="Shipment and Delivery"
          isOpen={openAccordion === "shipment"}
          onToggle={() => toggleAccordion("shipment")}
        >
          <div style={prose}>
            <p style={{ margin: "0 0 1px" }}>
              Complimentary shipping across India.
            </p>
            <p style={{ margin: "0 0 1px" }}>
              Orders are dispatched within 2-3 business days.
            </p>
            <p style={{ margin: " 0 0 1px" }}>
              Delivery usually takes 5–8 business days from the date of dispatch
            </p>
          </div>
        </AccordionRow>

        <AccordionRow
          title="Return and Exchange"
          isOpen={openAccordion === "returns"}
          onToggle={() => toggleAccordion("returns")}
        >
          <div style={prose}>
            <p style={{ margin: "0 0 1px" }}>
              We accept returns/exchanges within 5 days of delivery.
            </p>
            <p style={{ margin: "0 0 1px" }}>
              Refunds will be applicable after the returned product passes our
              quality check
            </p>
          </div>
        </AccordionRow>

        <HR />
      </section>

      {/* SIZE CHART MODAL */}
      <AnimatePresence>
        {openSizeChart && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9990,
              background: "rgba(0,0,0,0.38)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "end",
            }}
          >
            <motion.div
              initial={{ scale: 0.94, y: 18 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 18 }}
              transition={{ duration: 0.2 }}
              className="
bg-white
w-full
md:w-[41%]
max-w-[820px]
relative
h-[40vh]
md:h-[83vh]
overflow-y-auto
rounded-t-lg
md:rounded-none
"
            >
              <button
                onClick={() => setOpenSizeChart(false)}
                className="px-1 py-1 absolute top-[12px] right-[10px] md:right-[6px]"
                style={{
                  background: "black",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "22px",
                  color: "#ffffff",
                }}
              >
                ✕
              </button>
              <MensSizeChart
                sizeGuide={sizeGuide}
                productName={product?.name}
                productSizes={sizeGuideProductSizes}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
