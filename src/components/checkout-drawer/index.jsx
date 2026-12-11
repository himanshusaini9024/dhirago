"use client";

import Link from "next/link";
import Script from "next/script";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Josefin_Sans } from "next/font/google";
import { toast } from "react-hot-toast";
import API from "../../lib/api";
import { handleCOD, handleOnlinePayment } from "../../lib/payment";
import { clearCart } from "../../store/reducers/cart";
import {
  formatINR,
  getItemMrp,
  getItemSellingPrice,
  summarizeCart,
} from "../../lib/cartPricing";
import {
  FIRST_ORDER_DISCOUNT_ENABLED,
  fetchFirstOrderQuote,
} from "../../lib/firstOrderDiscount";
import {
  COUPON_APPLY_ENABLED,
  FEATURED_COUPON_CODE,
  fetchCouponQuote,
} from "../../lib/coupon";
import { savePendingPurchase } from "../../lib/trackPurchase";
import {
  fbEvent,
  getMetaBrowserIds,
  newEventId,
} from "../../lib/facebookPixel";
import { sendMetaEvent } from "../../lib/meta";
import { metaContentId } from "../../lib/metaContentId";
import { pushGaEcommerce } from "../../lib/gaEcommerce";
import {
  CHECKOUT_DRAWER_EVENT,
  closeCheckoutDrawer,
} from "../../lib/checkoutDrawer";
import AddressAutocomplete from "../AddressAutocomplete";
import "./address-ac.scss";

const josefin = Josefin_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

const COD_CHARGE = 200;
const baseURL = process.env.NEXT_PUBLIC_IMG_URL;

function thumbUrl(thumb) {
  const url = typeof thumb === "string" ? thumb : thumb?.url;
  if (!url) return "/images/placeholder.png";
  return url.startsWith("http") ? url : `${baseURL || ""}${url}`;
}

function formatAddressLine(addr) {
  if (!addr) return "";
  return [addr.address1, addr.address2, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(", ");
}

const PAYMENT_OPTIONS = [
  {
    id: "upi",
    method: "online",
    label: "Online payment",
    hint: "GPay, PhonePe, Paytm,Visa, Mastercard, RuPay,All major banks & more",
  },
  {
    id: "cod",
    method: "cod",
    label: "Cash on delivery",
    hint: `+${formatINR(COD_CHARGE)} COD charge`,
  },
];

const emptyForm = {
  name: "",
  phone: "",
  email: "",
  address1: "",
  address2: "",
  city: "",
  state: "",
  country: "India",
  pincode: "",
  type: "home",
  is_default: false,
};

export default function CheckoutDrawer() {
  const dispatch = useDispatch();
  const router = useRouter();
  const cartItems = useSelector((s) => s.cart?.cartItems || []);
  const userdata = useSelector((s) => s.auth?.user);
  const customer_id = userdata?.customer_id;

  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState("checkout"); // checkout | addresses | form
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailError, setEmailError] = useState("");
  const [email, setEmail] = useState("");
  const [paymentOption, setPaymentOption] = useState("upi");
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [addressError, setAddressError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [editingAddress, setEditingAddress] = useState(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [coupon, setCoupon] = useState({
    valid: false,
    code: null,
    label: null,
    discount: 0,
    message: null,
  });
  const [firstOrder, setFirstOrder] = useState({
    eligible: false,
    discount: 0,
    total: 0,
    label: null,
  });

  const orderSubmittingRef = useRef(false);
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;

  const paymentMethod =
    PAYMENT_OPTIONS.find((o) => o.id === paymentOption)?.method || "online";

  const { originalTotal, payableTotal: productTotal, savings } = useMemo(
    () => summarizeCart(cartItems),
    [cartItems],
  );

  const itemCount = useMemo(
    () => cartItems.reduce((a, c) => a + (Number(c.quantity) || 0), 0),
    [cartItems],
  );

  useEffect(() => {
    const onEvent = (e) => {
      const shouldOpen = e?.detail?.open !== false;
      setOpen(shouldOpen);
      if (shouldOpen) {
        setPanel("checkout");
        setSummaryOpen(false);
        setCouponOpen(false);
        setAddressError("");
        setEmailError("");
        setCoupon({
          valid: false,
          code: null,
          label: null,
          discount: 0,
          message: null,
        });
        setCouponInput("");
        orderSubmittingRef.current = false;
      }
    };
    window.addEventListener(CHECKOUT_DRAWER_EVENT, onEvent);
    return () => window.removeEventListener(CHECKOUT_DRAWER_EVENT, onEvent);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (panel !== "checkout") {
        setPanel("checkout");
        return;
      }
      setOpen(false);
      closeCheckoutDrawer();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, panel]);

  useEffect(() => {
    if (!open) return;
    const saved =
      typeof window !== "undefined"
        ? localStorage.getItem("user_email") || ""
        : "";
    setEmail(saved);
    setEmailDraft(saved);
    setEmailConfirmed(Boolean(saved && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(saved)));
  }, [open]);

  const syncEmailFromAddress = useCallback((addr) => {
    const next = (addr?.email || "").trim();
    if (!next) return;
    setEmail(next);
    setEmailDraft(next);
    setEmailConfirmed(true);
    setEmailError("");
    localStorage.setItem("user_email", next);
  }, []);

  const fetchAddresses = useCallback(
    async (preferId) => {
      try {
        const res = await API.get("/addresses");
        const list = res.data || [];
        setAddresses(list);
        if (preferId) {
          const found = list.find((a) => a.id === preferId) || list[0] || null;
          setSelectedAddress(found);
          if (found) syncEmailFromAddress(found);
          return;
        }
        setSelectedAddress((prev) => {
          if (prev?.id) {
            const found = list.find((a) => a.id === prev.id);
            if (found) {
              syncEmailFromAddress(found);
              return found;
            }
          }
          const first = list[0] || null;
          if (first) syncEmailFromAddress(first);
          return first;
        });
      } catch {
        /* ignore */
      }
    },
    [syncEmailFromAddress],
  );

  useEffect(() => {
    if (!open || !cartItems.length) return;
    fetchAddresses();
  }, [open, cartItems.length, fetchAddresses]);

  useEffect(() => {
    if (!open || !FIRST_ORDER_DISCOUNT_ENABLED || !cartItems.length || !customer_id) {
      setFirstOrder({ eligible: false, discount: 0, total: 0, label: null });
      return;
    }
    let cancelled = false;
    (async () => {
      const quote = await fetchFirstOrderQuote(cartItems);
      if (cancelled) return;
      setFirstOrder({
        eligible: Boolean(quote?.eligible),
        discount: Number(quote?.discount) || 0,
        total: Number(quote?.total) || productTotal,
        label: quote?.label || null,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [open, cartItems, customer_id, productTotal]);

  const firstOrderDiscount =
    FIRST_ORDER_DISCOUNT_ENABLED && firstOrder.eligible
      ? firstOrder.discount
      : 0;
  const couponDiscount =
    COUPON_APPLY_ENABLED && coupon.valid ? Number(coupon.discount) || 0 : 0;
  const merchandiseTotal = Math.max(
    0,
    (FIRST_ORDER_DISCOUNT_ENABLED && firstOrder.eligible
      ? firstOrder.total
      : productTotal) - couponDiscount,
  );
  const codCharge = paymentMethod === "cod" ? COD_CHARGE : 0;
  const payableTotal = merchandiseTotal + codCharge;

  const confirmEmail = () => {
    const value = emailDraft.trim();
    if (!value) {
      setEmailError("Email is required");
      setEmailConfirmed(false);
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setEmailError("Enter a valid email address");
      setEmailConfirmed(false);
      return false;
    }
    setEmail(value);
    setEmailConfirmed(true);
    setEmailError("");
    localStorage.setItem("user_email", value);
    toast.success("Email confirmed");
    return true;
  };

  const applyCoupon = async () => {
    if (!COUPON_APPLY_ENABLED) return;
    const code = String(couponInput || "").trim();
    if (!code) {
      setCoupon({
        valid: false,
        code: null,
        label: null,
        discount: 0,
        message: "Enter a coupon code",
      });
      return;
    }
    if (!customer_id) {
      setCoupon({
        valid: false,
        code: null,
        label: null,
        discount: 0,
        message: "Please login to apply a coupon",
      });
      return;
    }
    setCouponLoading(true);
    try {
      const quote = await fetchCouponQuote(cartItems, code);
      setCoupon({
        valid: quote.valid,
        code: quote.code,
        label: quote.label,
        discount: quote.discount,
        message: quote.message,
      });
      if (quote.valid) setCouponInput(quote.code || code.toUpperCase());
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => {
    setCoupon({
      valid: false,
      code: null,
      label: null,
      discount: 0,
      message: null,
    });
    setCouponInput("");
  };

  const openAddAddress = () => {
    setEditingAddress(null);
    setForm({
      ...emptyForm,
      name: userdata?.name || userdata?.first_name || "",
      phone: userdata?.phone || userdata?.mobile || "",
      email: email || emailDraft || userdata?.email || "",
    });
    setFormErrors({});
    setPanel("form");
  };

  const openEditAddress = (addr) => {
    setEditingAddress(addr);
    setForm({
      name: addr.name || "",
      phone: addr.phone || "",
      email: addr.email || email || "",
      address1: addr.address1 || "",
      address2: addr.address2 || "",
      city: addr.city || "",
      state: addr.state || "",
      country: addr.country || "India",
      pincode: addr.pincode || "",
      type: addr.type || "home",
      is_default: Boolean(addr.is_default),
    });
    setFormErrors({});
    setPanel("form");
  };

  const validateForm = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required";
    if (!form.phone) e.phone = "Phone is required";
    else if (!/^[6-9]\d{9}$/.test(form.phone))
      e.phone = "Enter valid 10-digit number";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      e.email = "Enter a valid email address";
    if (!form.address1.trim()) e.address1 = "Address is required";
    if (!form.city.trim()) e.city = "City is required";
    if (!form.state.trim()) e.state = "State is required";
    if (!form.pincode) e.pincode = "Pincode is required";
    else if (!/^\d{6}$/.test(form.pincode))
      e.pincode = "Enter valid 6-digit pincode";
    setFormErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSaveAddress = async () => {
    if (!validateForm()) return;
    setSavingAddress(true);
    const payload = { ...form, email: form.email.trim() };
    try {
      let saved;
      if (editingAddress?.id) {
        const res = await API.put(`/addresses/${editingAddress.id}`, payload);
        saved = res.data;
      } else {
        const res = await API.post("/addresses", payload);
        saved = res.data;
      }
      syncEmailFromAddress(saved || payload);
      await fetchAddresses(saved?.id || editingAddress?.id);
      setSelectedAddress(saved);
      setPanel("checkout");
      setEditingAddress(null);
      setForm(emptyForm);
      setFormErrors({});
      setAddressError("");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not save address");
    } finally {
      setSavingAddress(false);
    }
  };

  const buildOrderData = (
    payment_status,
    payment_id,
    razorpay_order_id,
    items,
  ) => {
    const qty = (items || []).reduce((a, c) => a + (c.quantity || 0), 0);
    return {
      sub_total: productTotal,
      customer_id,
      total_amount: payableTotal,
      coupon:
        firstOrderDiscount + couponDiscount > 0
          ? firstOrderDiscount + couponDiscount
          : null,
      coupon_code: COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : null,
      quantity: qty,
      payment_method: payment_status === "paid" ? "online" : "cod",
      payment_status,
      payment_id,
      razorpay_order_id,
      cod_charge: payment_status === "paid" ? 0 : codCharge,
      first_name: selectedAddress?.name,
      last_name: selectedAddress?.name,
      email: (selectedAddress?.email || email || "").trim(),
      phone: selectedAddress?.phone,
      address1: selectedAddress?.address1,
      address2: selectedAddress?.address2,
      state: selectedAddress?.state,
      city: selectedAddress?.city,
      pincode: selectedAddress?.pincode,
      items,
    };
  };

  const createOrder = async (
    payment_status,
    payment_id,
    razorpay_order_id,
    itemsSnapshot,
    razorpay_signature,
  ) => {
    if (orderSubmittingRef.current) return;
    const resolvedEmail = (selectedAddress?.email || email || "").trim();
    if (!resolvedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
      if (payment_status === "paid") {
        alert(
          `Your payment was received${payment_id ? ` (payment ID ${payment_id})` : ""}. Email is missing — contact support with this payment ID. Do not pay again.`,
        );
        return;
      }
      setEmailError("Please confirm your email");
      return;
    }

    const items = Array.isArray(itemsSnapshot)
      ? itemsSnapshot
      : cartItemsRef.current;
    const qty = (items || []).reduce((a, c) => a + (c.quantity || 0), 0);
    if (!items?.length || qty < 1) {
      alert("Your cart is empty. Please add items before placing an order.");
      return;
    }

    orderSubmittingRef.current = true;
    const orderData = buildOrderData(
      payment_status,
      payment_id,
      razorpay_order_id,
      items,
    );
    try {
      const { data } = await API.post("/orders", {
        ...orderData,
        razorpay_signature,
        meta: getMetaBrowserIds(),
      });
      const created = data?.order || data || {};
      if (created.order_number) {
        savePendingPurchase({
          ...orderData,
          order_number: created.order_number,
          id: created.id,
          total_amount: created.total_amount ?? payableTotal,
          items,
        });
      }

      // Clear cart & coupon state immediately so next order starts fresh.
      removeCoupon();
      setCouponOpen(false);
      orderSubmittingRef.current = false;
      dispatch(clearCart());
      localStorage.removeItem("cartItems");
      API.post("/save-cart", { cart: [] }).catch(() => {});

      setOpen(false);
      closeCheckoutDrawer();
      router.replace("/success");
    } catch (err) {
      orderSubmittingRef.current = false;
      const message =
        payment_status === "paid"
          ? `Your payment was received${payment_id ? ` (payment ID ${payment_id})` : ""}. We're confirming your order — please don't pay again.`
          : err?.response?.data?.message ||
            "Unable to place order. Please try again.";
      alert(message);
      if (coupon.valid) removeCoupon();
    }
  };

  const trackCheckout = () => {
    const items = cartItems || [];
    const numItems = items.reduce((a, c) => a + (c.quantity || 0), 0);
    const eventID = newEventId("checkout");
    const contents = items
      .map((i) => {
        const id = metaContentId(i);
        if (!id) return null;
        return {
          id,
          quantity: i.quantity || 1,
          item_price: Number(i.price) || 0,
        };
      })
      .filter(Boolean);
    const metaData = {
      content_ids: contents.map((c) => c.id),
      contents,
      content_type: "product",
      num_items: numItems,
      value: payableTotal,
      currency: "INR",
    };
    fbEvent("InitiateCheckout", metaData, eventID);
    sendMetaEvent({
      event_name: "InitiateCheckout",
      event_id: eventID,
      custom_data: metaData,
    });
    pushGaEcommerce("begin_checkout", {
      currency: "INR",
      value: payableTotal,
      coupon: COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : undefined,
      items,
    });
    pushGaEcommerce("add_shipping_info", {
      currency: "INR",
      value: payableTotal,
      shipping_tier: "standard",
      coupon: COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : undefined,
      items,
    });
    pushGaEcommerce("add_payment_info", {
      currency: "INR",
      value: payableTotal,
      payment_type: paymentMethod === "online" ? "online" : "cod",
      coupon: COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : undefined,
      items,
    });
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddress) {
      setAddressError("Please add a delivery address to continue");
      if (addresses.length) setPanel("addresses");
      else openAddAddress();
      return;
    }
    setAddressError("");
    if (!emailConfirmed && !confirmEmail()) {
      toast.error("Confirm your email to continue");
      return;
    }
    if (!cartItems?.length) {
      toast.error("Your bag is empty");
      return;
    }
    if (processing || orderSubmittingRef.current) return;
    setProcessing(true);
    trackCheckout();
    try {
      if (paymentMethod === "online") {
        await handleOnlinePayment({
          priceTotal: payableTotal,
          selectedAddress,
          cartItems,
          checkoutData: buildOrderData("paid", null, null, cartItems),
          createOrder,
          email: (selectedAddress?.email || email || "").trim(),
          couponCode:
            COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : null,
        });
      } else {
        await handleCOD({
          createOrder,
          email,
          priceTotal: payableTotal,
          cartItems,
        });
      }
    } finally {
      setProcessing(false);
    }
  };

  const closeAll = () => {
    setOpen(false);
    closeCheckoutDrawer();
  };

  const goBack = () => {
    if (panel === "form" && addresses.length) {
      setPanel("addresses");
      return;
    }
    if (panel !== "checkout") {
      setPanel("checkout");
      return;
    }
    closeAll();
  };

  const totalSavings = savings + firstOrderDiscount + couponDiscount;
  const readyToPay = Boolean(
    selectedAddress &&
      emailConfirmed &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || emailDraft) &&
      cartItems.length,
  );
  const missingSteps = [
    !selectedAddress ? "Add delivery address" : null,
    !emailConfirmed ? "Confirm email" : null,
  ].filter(Boolean);

  const payLabel =
    paymentMethod === "online"
      ? processing
        ? "Opening payment..."
        : readyToPay
          ? `Pay securely · ${formatINR(payableTotal)}`
          : `Continue · ${formatINR(payableTotal)}`
      : processing
        ? "Placing order..."
        : readyToPay
          ? `Place COD order · ${formatINR(payableTotal)}`
          : `Continue · ${formatINR(payableTotal)}`;

  const applyFeaturedCoupon = async () => {
    setCouponOpen(true);
    setCouponInput(FEATURED_COUPON_CODE);
    if (!COUPON_APPLY_ENABLED) return;
    if (!customer_id) {
      setCoupon({
        valid: false,
        code: null,
        label: null,
        discount: 0,
        message: "Please login to apply a coupon",
      });
      return;
    }
    setCouponLoading(true);
    try {
      const quote = await fetchCouponQuote(cartItems, FEATURED_COUPON_CODE);
      setCoupon({
        valid: quote.valid,
        code: quote.code,
        label: quote.label,
        discount: quote.discount,
        message: quote.message,
      });
      if (quote.valid) setCouponInput(quote.code || FEATURED_COUPON_CODE);
    } finally {
      setCouponLoading(false);
    }
  };

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <AnimatePresence>
        {open && (
          <div
            className={`${josefin.className} fixed inset-0 z-[85] flex items-end justify-center md:items-center md:p-6`}
            role="dialog"
            aria-modal="true"
            aria-label="Checkout"
          >
            <motion.button
              type="button"
              aria-label="Close checkout"
              onClick={closeAll}
              className="absolute inset-0 h-full w-full cursor-default bg-black/50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            />

            <motion.aside
              className="relative z-[1] flex h-[min(96svh,100%)] w-full max-w-[520px] flex-col overflow-hidden bg-white text-[#111] shadow-[0_24px_80px_-20px_rgba(0,0,0,0.45)] md:h-[min(860px,92vh)] md:rounded-2xl"
              initial={{ y: 40, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 28, opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Header */}
              <div className="relative flex items-center justify-center border-b border-[#ececec] px-12 py-4">
                <button
                  type="button"
                  onClick={goBack}
                  aria-label="Back"
                  className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#111]"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M15 18l-6-6 6-6"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <p className="font-futura text-[15px] tracking-[0.28em]">
                  DHIRAGO
                </p>
                <button
                  type="button"
                  onClick={closeAll}
                  aria-label="Close checkout"
                  className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center text-[#111] md:flex"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path
                      d="M1 1l12 12M13 1L1 13"
                      stroke="currentColor"
                      strokeWidth="1.3"
                    />
                  </svg>
                </button>
              </div>

              <div className="bg-[#1a1a1a] px-4 py-2.5 text-center text-[11px] tracking-[0.04em] text-white">
                Free Exchange and Return | Extra benefit on prepaid
              </div>

              {/* Easy progress + savings */}
              <div className="border-b border-[#ececec] bg-[#fafafa] px-5 py-3">
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-1 ${
                        selectedAddress
                          ? "bg-[#e8f6ee] text-[#1f8a4c]"
                          : "bg-[#eee] text-[#666]"
                      }`}
                    >
                      1. Address{selectedAddress ? " ✓" : ""}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 ${
                        emailConfirmed
                          ? "bg-[#e8f6ee] text-[#1f8a4c]"
                          : "bg-[#eee] text-[#666]"
                      }`}
                    >
                      2. Email{emailConfirmed ? " ✓" : ""}
                    </span>
                    <span className="rounded-full bg-[#eee] px-2.5 py-1 text-[#666]">
                      3. Pay
                    </span>
                  </div>
                  {totalSavings > 0 && (
                    <span className="shrink-0 font-medium text-[#1f8a4c]">
                      Save {formatINR(totalSavings)}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[12px] text-[#555]">
                  {totalSavings > 0
                    ? `You save ${formatINR(totalSavings)} on this order`
                    : "Secure checkout · Free shipping across India"}
                  {paymentMethod === "cod"
                    ? ` · COD adds ${formatINR(COD_CHARGE)}`
                    : ` · Prepaid skips ${formatINR(COD_CHARGE)} COD fee`}
                </p>
              </div>

              <div
                className={`flex-1 ${
                  panel === "form" ? "overflow-y-auto overflow-x-visible" : "overflow-y-auto"
                }`}
              >
                {panel === "checkout" && (
                  <div className="pb-6">
                    {/* Order summary */}
                    <button
                      type="button"
                      onClick={() => setSummaryOpen((v) => !v)}
                      className="flex w-full items-center justify-between border-b border-[#ececec] px-5 py-4 text-left"
                    >
                      <span className="text-[13px] text-[#333]">
                        Order summary ({itemCount}{" "}
                        {itemCount === 1 ? "item" : "items"})
                      </span>
                      <span className="flex items-center gap-2 text-[14px] font-medium">
                        {formatINR(payableTotal)}
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          className={`transition ${summaryOpen ? "rotate-180" : ""}`}
                        >
                          <path
                            d="M6 9l6 6 6-6"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {summaryOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden border-b border-[#ececec] bg-[#fafafa]"
                        >
                          <ul className="space-y-3 px-5 py-4">
                            {cartItems.map((item) => {
                              const selling = getItemSellingPrice(item);
                              const mrp = getItemMrp(item);
                              const qty = Number(item.quantity) || 1;
                              return (
                                <li
                                  key={`${item.id}-${item.size}-${item.color}`}
                                  className="flex gap-3"
                                >
                                  <img
                                    src={thumbUrl(item.thumb)}
                                    alt=""
                                    className="h-16 w-12 object-cover bg-[#eee]"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-[12px] uppercase tracking-[0.06em]">
                                      {item.name}
                                    </p>
                                    <p className="mt-1 text-[11px] text-[#666]">
                                      {item.size
                                        ? `Size ${String(item.size).toUpperCase()}`
                                        : ""}
                                      {item.size && item.quantity
                                        ? " · "
                                        : ""}
                                      Qty {qty}
                                    </p>
                                    <p className="mt-1 text-[12px]">
                                      {formatINR(selling * qty)}
                                      {mrp > selling && (
                                        <span className="ml-2 text-[11px] text-[#999] line-through">
                                          {formatINR(mrp * qty)}
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                          <div className="space-y-1.5 border-t border-[#ececec] px-5 py-3 text-[12px]">
                            <div className="flex justify-between">
                              <span className="text-[#666]">Bag total</span>
                              <span>{formatINR(originalTotal)}</span>
                            </div>
                            {savings > 0 && (
                              <div className="flex justify-between text-[#1f8a4c]">
                                <span>Product savings</span>
                                <span>-{formatINR(savings)}</span>
                              </div>
                            )}
                            {firstOrderDiscount > 0 && (
                              <div className="flex justify-between text-[#1f8a4c]">
                                <span>{firstOrder.label || "First order"}</span>
                                <span>-{formatINR(firstOrderDiscount)}</span>
                              </div>
                            )}
                            {couponDiscount > 0 && (
                              <div className="flex justify-between text-[#1f8a4c]">
                                <span>Coupon ({coupon.code})</span>
                                <span>-{formatINR(couponDiscount)}</span>
                              </div>
                            )}
                            {codCharge > 0 && (
                              <div className="flex justify-between">
                                <span className="text-[#666]">COD charge</span>
                                <span>{formatINR(codCharge)}</span>
                              </div>
                            )}
                            <div className="flex justify-between pt-1 text-[13px] font-medium">
                              <span>To pay</span>
                              <span>{formatINR(payableTotal)}</span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Coupon */}
                    {COUPON_APPLY_ENABLED && (
                      <div className="border-b border-[#ececec] px-5 py-3">
                        <button
                          type="button"
                          onClick={() => setCouponOpen((v) => !v)}
                          className="flex w-full items-center justify-between text-left"
                        >
                          <span className="flex items-center gap-2 text-[13px]">
                            <span className="text-[#1f8a4c]">+</span>
                            {coupon.valid
                              ? `Coupon ${coupon.code} applied (−${formatINR(couponDiscount)})`
                              : "Add coupon"}
                          </span>
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            className={`transition ${couponOpen ? "rotate-180" : ""}`}
                          >
                            <path
                              d="M6 9l6 6 6-6"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                            />
                          </svg>
                        </button>
                        {!coupon.valid && (
                          <button
                            type="button"
                            onClick={applyFeaturedCoupon}
                            disabled={couponLoading}
                            className="mt-3 rounded-full border border-[#1f8a4c]/30 bg-[#e8f6ee] px-3 py-1.5 text-[11px] text-[#1f8a4c] transition hover:border-[#1f8a4c] disabled:opacity-50"
                          >
                            Tap to apply {FEATURED_COUPON_CODE}
                          </button>
                        )}
                        {couponOpen && (
                          <div className="mt-3 flex gap-2">
                            <input
                              value={couponInput}
                              onChange={(e) =>
                                setCouponInput(e.target.value.toUpperCase())
                              }
                              placeholder={FEATURED_COUPON_CODE}
                              className="h-10 flex-1 border border-[#ddd] px-3 text-[13px] outline-none focus:border-black"
                            />
                            {coupon.valid ? (
                              <button
                                type="button"
                                onClick={removeCoupon}
                                className="h-10 border border-black px-3 text-[11px] uppercase tracking-[0.12em]"
                              >
                                Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={applyCoupon}
                                disabled={couponLoading}
                                className="h-10 bg-black px-3 text-[11px] uppercase tracking-[0.12em] text-white disabled:opacity-50"
                              >
                                {couponLoading ? "..." : "Apply"}
                              </button>
                            )}
                          </div>
                        )}
                        {coupon.message && (
                          <p
                            className={`mt-2 text-[11px] ${
                              coupon.valid ? "text-[#1f8a4c]" : "text-[#9a3f35]"
                            }`}
                          >
                            {coupon.message}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Delivery */}
                    <div className="border-b border-[#ececec] px-5 py-4">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-[13px] font-medium">Delivery details</p>
                        <button
                          type="button"
                          onClick={() =>
                            selectedAddress
                              ? setPanel("addresses")
                              : openAddAddress()
                          }
                          className="text-[12px] text-[#555] underline underline-offset-2"
                        >
                          {selectedAddress ? "Change" : "Add"}
                        </button>
                      </div>

                      {selectedAddress ? (
                        <div className="rounded-md border border-[#ececec] bg-[#fafafa] p-3">
                          <p className="text-[13px] font-medium">
                            {selectedAddress.name}
                            {selectedAddress.type ? (
                              <span className="ml-2 rounded bg-[#eee] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.08em] text-[#555]">
                                {selectedAddress.type}
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-1 text-[12px] leading-relaxed text-[#555]">
                            {formatAddressLine(selectedAddress)}
                          </p>
                          {selectedAddress.phone && (
                            <p className="mt-1 text-[12px] text-[#555]">
                              {selectedAddress.phone}
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={openAddAddress}
                          className="w-full border border-dashed border-[#ccc] px-3 py-4 text-[12px] text-[#666]"
                        >
                          Add a delivery address
                        </button>
                      )}
                      {addressError && (
                        <p className="mt-2 text-[11px] text-[#9a3f35]">
                          {addressError}
                        </p>
                      )}

                      <div className="mt-4">
                        <p className="mb-2 text-[12px] text-[#666]">
                          {emailConfirmed
                            ? "Order updates will be sent to"
                            : "Enter your email address to receive order updates"}
                        </p>
                        <div
                          className={`flex overflow-hidden rounded-md border ${
                            emailError
                              ? "border-[#c0392b]"
                              : emailConfirmed
                                ? "border-[#1f8a4c]"
                                : "border-[#ddd]"
                          }`}
                        >
                          <input
                            type="email"
                            value={emailDraft}
                            onChange={(e) => {
                              setEmailDraft(e.target.value);
                              setEmailConfirmed(false);
                              setEmailError("");
                            }}
                            placeholder="Confirm your email"
                            className="h-11 flex-1 px-3 text-[13px] outline-none"
                          />
                          <button
                            type="button"
                            onClick={confirmEmail}
                            className="bg-[#1a1a1a] px-3 text-[11px] uppercase tracking-[0.08em] text-white"
                          >
                            {emailConfirmed ? "Confirmed" : "Confirm email"}
                          </button>
                        </div>
                        {emailError && (
                          <p className="mt-1.5 text-[11px] text-[#9a3f35]">
                            {emailError}
                          </p>
                        )}
                      </div>

                      <p className="mt-3 text-[12px] text-[#1f8a4c]">
                        Free shipping for you
                      </p>
                    </div>

                    {/* Payment */}
                    <div className="px-5 py-4">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <p className="text-[13px] font-medium">Payment methods</p>
                        <button
                          type="button"
                          onClick={() => setPaymentOption("upi")}
                          className="text-[11px] text-[#1f8a4c] underline underline-offset-2"
                        >
                          Recommended: UPI
                        </button>
                      </div>
                      <div className="mb-3 rounded-md border border-[#d8efe0] bg-[#f3fbf6] px-3 py-2 text-[11px] text-[#1f8a4c]">
                        Pay online to skip {formatINR(COD_CHARGE)} COD charge.
                        UPI / Card / Net Banking open in a secure Razorpay window.
                      </div>
                      <div className="space-y-2">
                        {PAYMENT_OPTIONS.map((opt) => {
                          const active = paymentOption === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPaymentOption(opt.id)}
                              className={`flex w-full items-center gap-3 rounded-md border px-3 py-3 text-left transition ${
                                active
                                  ? "border-black bg-[#fafafa]"
                                  : "border-[#e5e5e5] hover:border-[#bbb]"
                              }`}
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                  active ? "border-black" : "border-[#aaa]"
                                }`}
                              >
                                {active && (
                                  <span className="h-2 w-2 rounded-full bg-black" />
                                )}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-[13px] text-black font-normal">
                                  {opt.label}
                                </span>
                                <span className="mt-0.5 block text-[11px] text-[#777]">
                                  {opt.hint}
                                </span>
                              </span>
                              {opt.method === "online" ? (
                                <span className="rounded bg-[#e8f6ee] px-2 py-0.5 text-[10px] font-medium text-[#1f8a4c]">
                                  No COD fee
                                </span>
                              ) : (
                                <span className="rounded bg-[#f5f5f5] px-2 py-0.5 text-[10px] font-medium text-[#666]">
                                  +{formatINR(COD_CHARGE)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {panel === "addresses" && (
                  <div className="px-5 py-4">
                    <p className="mb-3 text-[13px] font-medium">
                      Select delivery address
                    </p>
                    <div className="space-y-3">
                      {addresses.map((addr) => {
                        const active = selectedAddress?.id === addr.id;
                        return (
                          <div
                            key={addr.id}
                            className={`w-full rounded-md border p-3 text-left ${
                              active
                                ? "border-black bg-[#fafafa]"
                                : "border-[#e5e5e5]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAddress(addr);
                                  syncEmailFromAddress(addr);
                                  setAddressError("");
                                  setPanel("checkout");
                                }}
                                className="min-w-0 flex-1 text-left"
                              >
                                <span className="block text-[13px] font-medium">
                                  {addr.name}
                                </span>
                                <span className="mt-1 block text-[12px] text-[#555]">
                                  {formatAddressLine(addr)}
                                </span>
                              </button>
                              <button
                                type="button"
                                className="shrink-0 text-[11px] underline"
                                onClick={() => openEditAddress(addr)}
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={openAddAddress}
                      className="mt-4 w-full border border-black py-3 text-[11px] uppercase tracking-[0.14em]"
                    >
                      Add new address
                    </button>
                  </div>
                )}

                {panel === "form" && (
                  <div className="checkout-drawer-ac space-y-3 px-5 py-4">
                    <p className="text-[13px] font-medium">
                      {editingAddress ? "Edit address" : "Add address"}
                    </p>
                    {[
                      ["name", "Full name"],
                      ["phone", "Phone"],
                      ["email", "Email"],
                    ].map(([key, label]) => (
                      <div key={key}>
                        <input
                          value={form[key]}
                          onChange={(e) =>
                            setForm({ ...form, [key]: e.target.value })
                          }
                          placeholder={label}
                          maxLength={key === "phone" ? 10 : undefined}
                          className={`h-11 w-full border px-3 text-[13px] outline-none focus:border-black ${
                            formErrors[key]
                              ? "border-[#c0392b]"
                              : "border-[#ddd]"
                          }`}
                        />
                        {formErrors[key] && (
                          <p className="mt-1 text-[11px] text-[#9a3f35]">
                            {formErrors[key]}
                          </p>
                        )}
                      </div>
                    ))}
                    <div>
                      <input
                        value={form.address1}
                        onChange={(e) =>
                          setForm({ ...form, address1: e.target.value })
                        }
                        placeholder="House / Flat / Building"
                        className={`h-11 w-full border px-3 text-[13px] outline-none focus:border-black ${
                          formErrors.address1
                            ? "border-[#c0392b]"
                            : "border-[#ddd]"
                        }`}
                      />
                      {formErrors.address1 && (
                        <p className="mt-1 text-[11px] text-[#9a3f35]">
                          {formErrors.address1}
                        </p>
                      )}
                    </div>
                    <AddressAutocomplete
                      key={editingAddress?.id || "new"}
                      label="Street / Landmark"
                      value={form.address2}
                      onChange={(val) =>
                        setForm((prev) => ({ ...prev, address2: val }))
                      }
                      setForm={setForm}
                      error={formErrors.address2}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {["city", "state"].map((key) => (
                        <div key={key}>
                          <input
                            value={form[key]}
                            onChange={(e) =>
                              setForm({ ...form, [key]: e.target.value })
                            }
                            placeholder={key === "city" ? "City" : "State"}
                            className={`h-11 w-full border px-3 text-[13px] outline-none focus:border-black ${
                              formErrors[key]
                                ? "border-[#c0392b]"
                                : "border-[#ddd]"
                            }`}
                          />
                          {formErrors[key] && (
                            <p className="mt-1 text-[11px] text-[#9a3f35]">
                              {formErrors[key]}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                    <input
                      value={form.pincode}
                      onChange={(e) =>
                        setForm({ ...form, pincode: e.target.value })
                      }
                      placeholder="Pincode"
                      maxLength={6}
                      className={`h-11 w-full border px-3 text-[13px] outline-none focus:border-black ${
                        formErrors.pincode
                          ? "border-[#c0392b]"
                          : "border-[#ddd]"
                      }`}
                    />
                    {formErrors.pincode && (
                      <p className="text-[11px] text-[#9a3f35]">
                        {formErrors.pincode}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveAddress}
                      disabled={savingAddress}
                      className="mt-2 h-12 w-full bg-black text-[12px] uppercase tracking-[0.16em] text-white disabled:opacity-50"
                    >
                      {savingAddress ? "Saving..." : "Save address"}
                    </button>
                  </div>
                )}
              </div>

              {panel === "checkout" && (
                <div className="border-t border-[#ececec] bg-white px-5 py-4">
                  {missingSteps.length > 0 && (
                    <p className="mb-2 text-center text-[11px] text-[#9a3f35]">
                      Still needed: {missingSteps.join(" · ")}
                    </p>
                  )}
                  <div className="mb-3 flex items-center justify-between text-[12px]">
                    <span className="text-[#666]">To pay</span>
                    <span className="text-[15px] font-medium">
                      {formatINR(payableTotal)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePlaceOrder}
                    disabled={processing || !cartItems.length}
                    className="flex h-12 w-full items-center justify-center bg-black text-[12px] font-medium uppercase tracking-[0.16em] text-white transition hover:bg-[#222] disabled:opacity-50"
                  >
                    {payLabel}
                  </button>
                  <p className="mt-3 text-center text-[10px] tracking-[0.04em] text-[#888]">
                    Secure payment · Free shipping · Easy returns
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-[#888]">
                    <Link href="/terms-conditions" className="underline">
                      T&C
                    </Link>
                    <span>·</span>
                    <Link href="/privacy" className="underline">
                      Privacy Policy
                    </Link>
                  </div>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
