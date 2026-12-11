"use client";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import Cookies from "js-cookie";
import SearchModal from "../../components/searchmodal";
import { useRouter, usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { motion, AnimatePresence } from "framer-motion";
import LoginDrawer from "./logindashboard";
import LoginDropdown from "./logindroopdown";
import { logout } from "../../store/authslice";
import API from "../../lib/api";
import { Josefin_Sans } from "next/font/google";
import { FESTIVE_SALE_ENABLED } from "../../lib/festiveSale";

const josefin = Josefin_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

/** Soft luxury easing — slow settle, no bounce */
const EASE_LUX = [0.22, 1, 0.36, 1];
const DROPDOWN_DURATION = 0.55;
const PANEL_DURATION = 0.48;

const SHOP_CATEGORIES = [
  { label: "Shirts", href: "/collections/shirts" },
  { label: "Bygones", href: "/collections/bygones" },
];

const NAV_LINKS = [
  { label: "Home", href: "/" },
  {
    label: "Shop",
    href: "/collections/shirts",
    children: SHOP_CATEGORIES,
  },
  { label: "About", href: "/about" },
  { label: "Materials", href: "/pages/better-materials" },
  { label: "Handwork", href: "/handwork" },
  { label: "Timeless", href: "/timeless" },
];

const MOBILE_NAV_LINKS = NAV_LINKS.filter((link) => link.href !== "/");

const ANNOUNCEMENTS = [
  ...(FESTIVE_SALE_ENABLED
    ? [<>Black Friday Sale- Flat 30% Off </>]
    : []),
  <>Free Shipping on all products</>,
  <>GET 10% OFF ON YOUR FIRST ORDER</>,
];

const dropdownVariants = {
  hidden: { opacity: 0, y: -8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DROPDOWN_DURATION,
      ease: EASE_LUX,
      when: "beforeChildren",
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.32, ease: EASE_LUX },
  },
};

const dropdownItemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.42, ease: EASE_LUX },
  },
};

const Header = () => {
  const dispatch = useDispatch();
  const [announceIndex, setAnnounceIndex] = useState(0);
  const pathname = usePathname();
  const cartItems = useSelector((state) => state.cart?.cartItems || []);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const isLoggedIn = useSelector((state) => state.auth.isLoggedIn);
  const user = useSelector((state) => state.auth.user);
  const [loginOpen, setLoginOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  /** null = root list; 'shop' = drill-down panel */
  const [mobilePanel, setMobilePanel] = useState(null);
  const shopCloseTimer = useRef(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Open login drawer when arriving from signup / deep links (?login=1)
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("login") === "1") {
        setLoginOpen(true);
        params.delete("login");
        const next = `${window.location.pathname}${
          params.toString() ? `?${params}` : ""
        }${window.location.hash || ""}`;
        window.history.replaceState({}, "", next);
      }
    } catch {
      /* ignore */
    }
  }, [pathname]);

  const cartCount = mounted ? cartItems.length : 0;

  const handleLogout = async () => {
    try {
      await API.post("/logout");
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      Cookies.remove("token");
      Cookies.remove("XSRF-TOKEN");
      dispatch(logout());
      setMenuOpen(false);
      router.replace("/");
    }
  };

  const [pastTop, setPastTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 8);
      setPastTop(window.scrollY > 60);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const overlay = pathname === "/" && !pastTop && !menuOpen;
  const tone = overlay ? "text-white" : "text-black";
  const bar = overlay ? "bg-white" : "bg-black";

  useEffect(() => {
    if (ANNOUNCEMENTS.length < 2) return;
    const t = setInterval(
      () => setAnnounceIndex((i) => (i + 1) % ANNOUNCEMENTS.length),
      3500,
    );
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!menuOpen) setMobilePanel(null);
  }, [menuOpen]);

  const openShop = () => {
    if (shopCloseTimer.current) clearTimeout(shopCloseTimer.current);
    setShopOpen(true);
  };

  const closeShopSoon = () => {
    if (shopCloseTimer.current) clearTimeout(shopCloseTimer.current);
    // Linger so the cursor can reach the panel without flicker
    shopCloseTimer.current = setTimeout(() => setShopOpen(false), 220);
  };

  useEffect(() => {
    return () => {
      if (shopCloseTimer.current) clearTimeout(shopCloseTimer.current);
    };
  }, []);

  const shopActive = SHOP_CATEGORIES.some(
    (c) => pathname === c.href || pathname.startsWith(`${c.href}/`),
  );

  const iconBtn = `inline-flex items-center justify-center w-9 h-9 ${tone} hover:opacity-60 transition-[opacity,color] duration-500`;

  const cycleAnnounce = (dir) => {
    if (ANNOUNCEMENTS.length < 2) return;
    setAnnounceIndex((i) =>
      dir === "next"
        ? (i + 1) % ANNOUNCEMENTS.length
        : (i - 1 + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length,
    );
  };

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <div
        className={`fixed left-0 w-full z-[60] bg-black text-white transition-[top] duration-500 ease-in ${
          overlay ? "-top-[60px]" : "top-0"
        }`}
      >
        <div className="relative h-[36px] overflow-hidden flex items-center justify-center">
          {ANNOUNCEMENTS.length > 1 && (
            <button
              type="button"
              aria-label="Previous announcement"
              onClick={() => cycleAnnounce("prev")}
              className="absolute left-3 sm:left-6 z-10 p-1 opacity-70 hover:opacity-100 transition-opacity"
            >
              <span aria-hidden className="text-[10px] tracking-widest">
                &lt;
              </span>
            </button>
          )}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={announceIndex}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE_LUX }}
              className="absolute inset-0 flex items-center justify-center px-10"
            >
              <Link
                href="/collections/shirts"
                className="font-fuutra text-center text-[10px] font-semibold uppercase sm:text-[12px] lg:tracking-[0.122rem]"
              >
                {ANNOUNCEMENTS[announceIndex]}
              </Link>
            </motion.div>
          </AnimatePresence>
          {ANNOUNCEMENTS.length > 1 && (
            <button
              type="button"
              aria-label="Next announcement"
              onClick={() => cycleAnnounce("next")}
              className="absolute right-3 sm:right-6 z-10 p-1 opacity-70 hover:opacity-100 transition-opacity"
            >
              <span aria-hidden className="text-[10px] tracking-widest">
                &gt;
              </span>
            </button>
          )}
        </div>
      </div>

      <header
        className={`
          fixed left-0 w-full z-50 p-2 ${tone}
          transition-[top,border-color,box-shadow,color] duration-500 ease-out
          ${overlay
            ? "top-0 bg-transparent border-b border-transparent pointer-events-none"
            : "top-[30px] bg-white border-b border-[#ddd] pointer-events-auto"}
          ${scrolled && !overlay ? "shadow-[0_1px_0_rgba(0,0,0,0.08)]" : ""}
        `}
      >
        {overlay && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/35 to-transparent"
          />
        )}
        <div className={`relative w-full ${overlay ? "" : "pointer-events-auto"}`}>
          <div className="relative flex items-center justify-between h-[56px] lg:h-[64px] px-4 sm:px-6 lg:px-10">
            <button
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className={`lg:invisible lg:pointer-events-none flex flex-col justify-center items-center w-9 h-9 relative z-10 ${
                overlay ? "pointer-events-auto" : ""
              }`}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              <span
                className={`w-5 h-[1.5px] absolute ${bar} transition-all duration-300 ${
                  menuOpen ? "rotate-45" : "-translate-y-1.5"
                }`}
              />
              <span
                className={`w-5 h-[1.5px] absolute ${bar} transition-all duration-300 ${
                  menuOpen ? "opacity-0" : ""
                }`}
              />
              <span
                className={`w-5 h-[1.5px] absolute ${bar} transition-all duration-300 ${
                  menuOpen ? "-rotate-45" : "translate-y-1.5"
                }`}
              />
            </button>

            <Link
              href="/"
              className={`${josefin.className} absolute z-[1] left-[3.75rem] sm:left-1/2 sm:-translate-x-1/2 text-[1.2rem] sm:text-[1.55rem] md:text-[1.65rem] lg:text-[1.85rem] tracking-[0.18em] sm:tracking-[0.28em] uppercase font-normal ${tone} hover:opacity-70 transition-[opacity,color] duration-500 ${
                overlay ? "pointer-events-auto" : ""
              }`}
            >
              Dhirago
            </Link>

            <div
              className={`flex items-center gap-0.5 sm:gap-1 z-10 ${
                overlay ? "pointer-events-auto" : ""
              }`}
            >
              {!isLoggedIn ? (
                <button
                  aria-label="Login"
                  title="Login"
                  onClick={() => setLoginOpen(true)}
                  className={iconBtn}
                >
                  <i aria-hidden="true" className="icon-avatar text-[17px]" />
                </button>
              ) : (
                <div className={tone}>
                  <LoginDropdown user={user} handleLogout={handleLogout} />
                </div>
              )}

              <button
                aria-label="Search products"
                title="Search products"
                onClick={() => setSearchOpen(true)}
                className={iconBtn}
              >
                <i aria-hidden="true" className="icon-search text-[17px]" />
              </button>

              <Link
                href="/cart"
                prefetch={false}
                className={`${iconBtn} relative`}
                aria-label={`Shopping cart (${cartCount} items)`}
                title="Shopping Cart"
              >
                <i aria-hidden="true" className="icon-cart text-[17px]" />
                {cartCount > 0 && (
                  <span
                    className={`absolute top-0.5 right-0.5 min-w-[14px] h-[14px] flex items-center justify-center text-[9px] px-0.5 rounded-full ${
                      overlay ? "bg-white text-black" : "bg-black text-white"
                    }`}
                  >
                    {cartCount}
                  </span>
                )}
              </Link>
            </div>
          </div>

          <nav
            className={`${josefin.className} pointer-events-none hidden lg:flex items-center justify-center gap-7 xl:gap-9 p-3.5 text-[11px] xl:text-[12px] tracking-[0.22em] uppercase`}
          >
            {NAV_LINKS.map((link) => {
              const active = link.children?.length
                ? shopActive
                : link.href === "/"
                  ? pathname === "/"
                  : pathname === link.href ||
                    pathname.startsWith(`${link.href}/`);

              if (link.children?.length) {
                return (
                  <div
                    key={link.label}
                    className="pointer-events-auto relative"
                    onMouseEnter={openShop}
                    onMouseLeave={closeShopSoon}
                    onFocus={openShop}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget)) {
                        closeShopSoon();
                      }
                    }}
                  >
                    <Link
                      href={link.href}
                      aria-expanded={shopOpen}
                      aria-haspopup="true"
                      onClick={() => setShopOpen(false)}
                      className={`relative uppercase transition-opacity duration-500 ${
                        active || shopOpen
                          ? "opacity-100"
                          : "opacity-80 hover:opacity-100"
                      }`}
                    >
                      {link.label}
                      <span
                        aria-hidden
                        className={`absolute left-0 -bottom-0.5 h-px bg-current transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          shopOpen || active ? "w-full opacity-100" : "w-0 opacity-0"
                        }`}
                      />
                    </Link>

                    <AnimatePresence>
                      {shopOpen && (
                        <motion.div
                          variants={dropdownVariants}
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          className="absolute left-1/2 top-full z-50 mt-4 min-w-[10.5rem] -translate-x-1/2 bg-white/95 backdrop-blur-sm py-2 shadow-[0_12px_40px_rgba(0,0,0,0.06)]"
                          role="menu"
                        >
                          {link.children.map((child) => {
                            const childActive =
                              pathname === child.href ||
                              pathname.startsWith(`${child.href}/`);
                            return (
                              <motion.div
                                key={child.href}
                                variants={dropdownItemVariants}
                              >
                                <Link
                                  href={child.href}
                                  role="menuitem"
                                  onClick={() => setShopOpen(false)}
                                  className={`block px-3 py-2.5 text-center text-[12px]  tracking-[0.04em] text-black transition-opacity duration-400 hover:opacity-50 ${
                                    childActive ? "opacity-100" : "opacity-75"
                                  }`}
                                >
                                  {child.label}
                                </Link>
                              </motion.div>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              }

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`pointer-events-auto transition-opacity duration-500 ${
                    active ? "opacity-100" : "opacity-80 hover:opacity-100"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="pointer-events-auto">
          <LoginDrawer open={loginOpen} setOpen={setLoginOpen} />
        </div>
      </header>

      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <AnimatePresence>
          {menuOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE_LUX }}
                  className="fixed inset-0 bg-black/35 backdrop-blur-[2px] z-[9998]"
                />
              </Dialog.Overlay>
              <Dialog.Content asChild>
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-100%" }}
                  transition={{ duration: 0.55, ease: EASE_LUX }}
                  className="fixed top-0 left-0 h-full w-[min(100vw,22rem)] bg-[#f7f6f4] z-[9999] flex flex-col shadow-2xl overflow-hidden"
                >
                  <Dialog.Title className="sr-only">Menu</Dialog.Title>

                  <div className="relative">
                      <img
                      src={`https://images.dhirago.com/ecommerce/banner/dsc06480.webp?${process.env.NEXT_PUBLIC_IMAGE_VERSION}`}
                      alt=""
                      className="w-full h-40 object-cover"
                    />
                    <button
                      aria-label="Close menu"
                      title="Close menu"
                      onClick={closeMenu}
                      className="w-9 h-9 -ml-1 float-right flex items-center justify-center text-black/80 hover:text-black transition-colors duration-300"
                    >
                      <span aria-hidden className="text-lg leading-none">
                        ×
                      </span>
                    </button>
                  </div>

                  <div
                    className={`relative flex-1 overflow-hidden ${josefin.className}`}
                  >
                    {/* Root panel */}
                    <motion.nav
                      animate={{
                        x: mobilePanel === "shop" ? "-28%" : "0%",
                        opacity: mobilePanel === "shop" ? 0.35 : 1,
                      }}
                      transition={{ duration: PANEL_DURATION, ease: EASE_LUX }}
                      className="absolute inset-0 overflow-y-auto px-6 pb-10"
                    >
                      {MOBILE_NAV_LINKS.map((link, i) => {
                        if (link.children?.length) {
                          return (
                            <motion.button
                              key={link.label}
                              type="button"
                              initial={{ opacity: 0, x: -16 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                delay: 0.12 + i * 0.05,
                                duration: 0.45,
                                ease: EASE_LUX,
                              }}
                              onClick={() => setMobilePanel("shop")}
                              className="flex w-full items-center justify-between py-[1.15rem] text-left text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                            >
                              {link.label}
                              <span
                                aria-hidden
                                className="text-[14px] font-light text-black/50"
                              >
                                ›
                              </span>
                            </motion.button>
                          );
                        }

                        return (
                          <motion.div
                            key={link.href}
                            initial={{ opacity: 0, x: -16 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{
                              delay: 0.12 + i * 0.05,
                              duration: 0.45,
                              ease: EASE_LUX,
                            }}
                          >
                            <Link
                              href={link.href}
                              onClick={closeMenu}
                              className="block py-[1.15rem] text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                            >
                              {link.label}
                            </Link>
                          </motion.div>
                        );
                      })}

                      <motion.div
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: 0.12 + MOBILE_NAV_LINKS.length * 0.05,
                          duration: 0.45,
                          ease: EASE_LUX,
                        }}
                      >
                        <Link
                          href="/cart"
                          prefetch={false}
                          onClick={closeMenu}
                          className="block py-[1.15rem] text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                        >
                          Cart ({cartCount})
                        </Link>
                      </motion.div>

                      {!isLoggedIn ? (
                        <motion.button
                          type="button"
                          initial={{ opacity: 0, x: -16 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            delay: 0.18 + MOBILE_NAV_LINKS.length * 0.05,
                            duration: 0.45,
                            ease: EASE_LUX,
                          }}
                          onClick={() => {
                            setLoginOpen(true);
                            closeMenu();
                          }}
                          className="w-full py-[1.15rem] text-left text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                        >
                          Login
                        </motion.button>
                      ) : (
                        <>
                          <Link
                            href="/account"
                            onClick={closeMenu}
                            className="block py-[1.15rem] text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                          >
                            My Profile
                          </Link>
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full py-[1.15rem] text-left text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                          >
                            Logout
                          </button>
                        </>
                      )}
                    </motion.nav>

                    {/* Shop drill-down panel */}
                    <AnimatePresence>
                      {mobilePanel === "shop" && (
                        <motion.div
                          key="shop-panel"
                          initial={{ x: "100%" }}
                          animate={{ x: 0 }}
                          exit={{ x: "100%" }}
                          transition={{
                            duration: PANEL_DURATION,
                            ease: EASE_LUX,
                          }}
                          className="absolute inset-0 bg-[#f7f6f4] overflow-y-auto px-6 pb-10"
                        >
                          <button
                            type="button"
                            onClick={() => setMobilePanel(null)}
                            className="flex items-center gap-2 py-[1.15rem] text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                          >
                            <span aria-hidden className="text-[14px] font-light">
                              ‹
                            </span>
                            Shop
                          </button>

                          {SHOP_CATEGORIES.map((child, i) => (
                            <motion.div
                              key={child.href}
                              initial={{ opacity: 0, x: 24 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{
                                delay: 0.12 + i * 0.07,
                                duration: 0.45,
                                ease: EASE_LUX,
                              }}
                            >
                              <Link
                                href={child.href}
                                onClick={closeMenu}
                                className="block py-[1.15rem] text-[13px] tracking-[0.2em] uppercase text-black border-b border-black/10"
                              >
                                {child.label}
                              </Link>
                            </motion.div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
};

export default Header;
