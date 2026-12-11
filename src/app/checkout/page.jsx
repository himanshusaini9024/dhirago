"use client";
import Link from "next/link";
import { useSelector, useDispatch } from "react-redux";
import { useEffect, useState, useRef, useMemo } from "react";
import API from "../../lib/api";
import { handleOnlinePayment, handleCOD } from "../../lib/payment";
import CheckoutItems from "../../components/checkout/items";
import { clearCart, setCart } from "../../store/reducers/cart";
import { useRouter } from "next/navigation";
// import "@/assets/css/checkout.scss";
import "../../assets/css/checkout.scss";
import AddressAutocomplete from "../../components/AddressAutocomplete";
import Script from "next/script";
import {
  FIRST_ORDER_DISCOUNT_ENABLED,
  fetchFirstOrderQuote,
} from "../../lib/firstOrderDiscount";
import { formatINR, summarizeCart } from "../../lib/cartPricing";
import { resolveProductPrice } from "../../lib/festiveSale";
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
  COUPON_APPLY_ENABLED,
  FEATURED_COUPON_CODE,
  fetchCouponQuote,
} from "../../lib/coupon";
import { useCartStock } from "../../lib/cartStock";
/* ─────────────────────────────────────────────
   FloatInput — premium labeled input
   ───────────────────────────────────────────── */
const FloatInput = ({
  label,
  value,
  onChange,
  error,
  type = "text",
  maxLength,
  inputRef,
  id,
}) => (
  <div>
    <div className="fi-wrap">
      <input
        id={id}
        ref={inputRef}
        type={type}
        value={value}
        onChange={onChange}
        maxLength={maxLength}
        className={value ? "fi-has-val" : ""}
      />
      <label htmlFor={id}>{label}</label>
    </div>
    {error && <p className="fi-error">{error}</p>}
  </div>
);

/* ─────────────────────────────────────────────
   CheckoutPage
   ───────────────────────────────────────────── */
const CheckoutPage = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  // ── email ──────────────────────────────────
  const [email, setEmail] = useState(() =>
    typeof window !== "undefined"
      ? localStorage.getItem("user_email") || ""
      : "",
  );
  const [emailError, setEmailError] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("user_email");
    if (saved) setEmail(saved);
  }, []);

  const validateEmail = () => {
    if (!email) {
      setEmailError("Email is required");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Enter a valid email address");
      return false;
    }
    setEmailError("");
    return true;
  };

  // ── cart ───────────────────────────────────
  const cartItems = useSelector((state) => state.cart.cartItems);
  const { stock, blocked: stockBlocked, recheck: recheckStock } =
    useCartStock(cartItems);
  const stockIssues = (stock?.lines ? Object.values(stock.lines) : []).filter(
    (line) => !line.ok,
  );
  const { originalTotal, payableTotal: productTotal, savings } = useMemo(
    () => summarizeCart(cartItems),
    [cartItems],
  );
  const userdata = useSelector((state) => state.auth.user);
  const customer_id = userdata?.customer_id;
  const [firstOrder, setFirstOrder] = useState({
    eligible: false,
    discount: 0,
    total: 0,
    label: null,
  });
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState({
    valid: false,
    code: null,
    label: null,
    discount: 0,
    message: null,
  });
  const [couponLoading, setCouponLoading] = useState(false);
  const [showAllCoupons, setShowAllCoupons] = useState(false);
  const [featuredOffer, setFeaturedOffer] = useState({
    code: FEATURED_COUPON_CODE,
    discount: 0,
    alreadyUsed: false,
    message: null,
    loading: false,
  });

  // ── payment ────────────────────────────────
  const COD_CHARGE = 200;
  const [paymentMethod, setPaymentMethod] = useState("online");
  useEffect(() => {
    const last = localStorage.getItem("paymentMethod");
    setPaymentMethod(last || "online");
  }, []);

  // Refresh live selling/MRP so checkout matches current catalog prices
  useEffect(() => {
    if (!cartItems?.length) return;
    let cancelled = false;
    const API_URL = process.env.NEXT_PUBLIC_API_URL;

    (async () => {
      try {
        const updated = await Promise.all(
          cartItems.map(async (item) => {
            if (!item.slug) return item;
            try {
              const res = await fetch(`${API_URL}/api/product/${item.slug}`, {
                cache: "no-store",
              });
              if (!res.ok) return item;
              const product = await res.json();
              const { selling, mrp, discount } = resolveProductPrice(product);
              return {
                ...item,
                price: selling,
                mrp,
                originalPrice: mrp,
                special_price: selling,
                currentPrice: selling,
                discount,
              };
            } catch {
              return item;
            }
          }),
        );

        if (cancelled) return;
        const changed = updated.some((item, i) => {
          const prev = cartItems[i];
          return (
            Number(item.price) !== Number(prev.price) ||
            Number(item.mrp) !== Number(prev.mrp ?? prev.originalPrice) ||
            Number(item.discount) !== Number(prev.discount || 0)
          );
        });
        if (changed) dispatch(setCart(updated));
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartItems.map((i) => i.slug).join("|")]);

  useEffect(() => {
    let cancelled = false;

    const loadQuote = async () => {
      if (!FIRST_ORDER_DISCOUNT_ENABLED || !cartItems?.length || !customer_id) {
        if (!cancelled) {
          setFirstOrder({
            eligible: false,
            discount: 0,
            total: productTotal,
            label: null,
          });
        }
        return;
      }

      const quote = await fetchFirstOrderQuote(cartItems);
      if (!cancelled) {
        setFirstOrder({
          eligible: quote.eligible,
          discount: quote.discount,
          total: quote.total,
          label: quote.label,
        });
      }
    };

    loadQuote();
    return () => {
      cancelled = true;
    };
  }, [cartItems, customer_id, productTotal]);

  // Prefetch featured coupon savings + already-used state for Apply card
  useEffect(() => {
    if (!COUPON_APPLY_ENABLED) return;

    let cancelled = false;

    const loadFeatured = async () => {
      if (!cartItems?.length) {
        if (!cancelled) {
          setFeaturedOffer((prev) => ({
            ...prev,
            discount: 0,
            alreadyUsed: false,
            message: null,
            loading: false,
          }));
        }
        return;
      }

      if (!customer_id) {
        if (!cancelled) {
          const estimateBase =
            FIRST_ORDER_DISCOUNT_ENABLED && firstOrder.eligible
              ? firstOrder.total
              : productTotal;
          setFeaturedOffer({
            code: FEATURED_COUPON_CODE,
            discount: Math.round(estimateBase * 0.05 * 100) / 100,
            alreadyUsed: false,
            message: "Please login to apply a coupon",
            loading: false,
          });
        }
        return;
      }

      if (!cancelled) {
        setFeaturedOffer((prev) => ({ ...prev, loading: true }));
      }

      const quote = await fetchCouponQuote(cartItems, FEATURED_COUPON_CODE);
      if (cancelled) return;

      const estimateBase =
        FIRST_ORDER_DISCOUNT_ENABLED && firstOrder.eligible
          ? firstOrder.total
          : productTotal;

      setFeaturedOffer({
        code: quote.code || FEATURED_COUPON_CODE,
        discount: quote.valid
          ? quote.discount
          : quote.alreadyUsed
            ? Math.round(estimateBase * 0.05 * 100) / 100
            : quote.discount || Math.round(estimateBase * 0.05 * 100) / 100,
        alreadyUsed: Boolean(quote.alreadyUsed),
        message: quote.message,
        loading: false,
      });
    };

    loadFeatured();
    return () => {
      cancelled = true;
    };
  }, [
    cartItems,
    customer_id,
    productTotal,
    firstOrder.eligible,
    firstOrder.total,
  ]);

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

  const applyCoupon = async (codeOverride) => {
    if (!COUPON_APPLY_ENABLED) return;
    const code = String(codeOverride || couponInput || "").trim();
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
      if (quote.valid) {
        setCouponInput(quote.code || code.toUpperCase());
      }
      if (
        String(quote.code || code).toUpperCase() === FEATURED_COUPON_CODE
      ) {
        setFeaturedOffer((prev) => ({
          ...prev,
          alreadyUsed: Boolean(quote.alreadyUsed),
          discount: quote.valid ? quote.discount : prev.discount,
          message: quote.message,
        }));
      }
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

  const featuredApplied =
    coupon.valid &&
    String(coupon.code || "").toUpperCase() === FEATURED_COUPON_CODE;
  const applyDisabledReason = !customer_id
    ? "Please login to apply a coupon"
    : featuredOffer.alreadyUsed
      ? "Already used this coupon"
      : featuredApplied
        ? "Coupon  applied"
        : couponLoading || featuredOffer.loading
          ? "Please wait"
          : null;
  const featuredApplyDisabled = Boolean(applyDisabledReason);

  // ── create order ───────────────────────────
  const orderSubmittingRef = useRef(false);
  const cartItemsRef = useRef(cartItems);
  cartItemsRef.current = cartItems;

  const buildOrderData = (
    payment_status,
    payment_id,
    razorpay_order_id,
    items,
  ) => {
    const qty = (items || []).reduce((a, c) => a + (c.quantity || 0), 0);
    return {
      sub_total: productTotal,
      customer_id: customer_id,
      total_amount: payableTotal,
      coupon:
        firstOrderDiscount + couponDiscount > 0
          ? firstOrderDiscount + couponDiscount
          : null,
      coupon_code:
        COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : null,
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

    // After Razorpay success, never silently abort — customer already paid.
    const resolvedEmail = (selectedAddress?.email || email || "").trim();
    if (resolvedEmail && resolvedEmail !== email) {
      setEmail(resolvedEmail);
      localStorage.setItem("user_email", resolvedEmail);
    }
    if (!resolvedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
      if (payment_status === "paid") {
        alert(
          `Your payment was received${payment_id ? ` (payment ID ${payment_id})` : ""}. Email is missing — contact support with this payment ID. Do not pay again.`,
        );
      } else if (!validateEmail()) {
        return;
      }
      if (payment_status === "paid") return;
    }

    const items = Array.isArray(itemsSnapshot)
      ? itemsSnapshot
      : cartItemsRef.current;
    const qty = (items || []).reduce((a, c) => a + (c.quantity || 0), 0);

    if (!items?.length || qty < 1) {
      if (payment_status === "paid") {
        alert(
          `Your payment was received${payment_id ? ` (payment ID ${payment_id})` : ""}. Order could not be saved from an empty cart — contact support with this payment ID. Do not pay again.`,
        );
      } else {
        alert("Your cart is empty. Please add items before placing an order.");
      }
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
      // Only the store order_number matches Laravel's Meta event_id (purchase_<order_number>).
      // Never use DB id / Razorpay id / tmp_ — that breaks Pixel ↔ CAPI dedupe.
      if (created.order_number) {
        savePendingPurchase({
          ...orderData,
          order_number: created.order_number,
          id: created.id,
          total_amount: created.total_amount ?? payableTotal,
          items,
        });
      }

      // Clear cart immediately so bag is empty before thank-you paints.
      dispatch(clearCart());
      localStorage.removeItem("cartItems");
      API.post("/save-cart", { cart: [] }).catch(() => {});
      router.replace("/success");
    } catch (err) {
      orderSubmittingRef.current = false;
      const message =
        payment_status === "paid"
          ? `Your payment was received${payment_id ? ` (payment ID ${payment_id})` : ""}. We're confirming your order — please don't pay again. If you don't hear from us, contact support with this payment ID.`
          : err?.response?.data?.message ||
            "Unable to place order. Please try again.";
      alert(message);
      if (coupon.valid) {
        // Re-check coupon in case it was already used
        removeCoupon();
      }
    }
  };

  // ── addresses ─────────────────────────────
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [addressError, setAddressError] = useState("");
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);

  const syncEmailFromAddress = (addr) => {
    const nextEmail = (addr?.email || "").trim();
    if (!nextEmail) return;
    setEmail(nextEmail);
    setEmailError("");
    localStorage.setItem("user_email", nextEmail);
  };

  const fetchAddresses = async (preferId) => {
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
  };

  useEffect(() => {
    if (cartItems?.length > 0) fetchAddresses();
  }, []);

  // ── address form ──────────────────────────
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
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const openAddAddress = () => {
    setEditingAddress(null);
    setForm({ ...emptyForm, email: email || "" });
    setErrors({});
    setAddressError("");
    setShowAddressModal(false);
    setShowAddModal(true);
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
    setErrors({});
    setShowAddressModal(false);
    setShowAddModal(true);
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
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSaveAddress = async () => {
    if (!validateForm()) return;
    setLoading(true);
    try {
      const payload = {
        ...form,
        email: form.email.trim(),
      };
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
      setShowAddModal(false);
      setEditingAddress(null);
      setForm(emptyForm);
      setErrors({});
    } catch (e) {
      console.log(e.response?.data);
      // Fallback if API only supports POST update
      if (editingAddress?.id && e.response?.status === 405) {
        try {
          const res = await API.post(`/addresses/${editingAddress.id}`, {
            ...payload,
            _method: "PUT",
          });
          syncEmailFromAddress(res.data || payload);
          await fetchAddresses(res.data?.id || editingAddress.id);
          setSelectedAddress(res.data);
          setShowAddModal(false);
          setEditingAddress(null);
          setForm(emptyForm);
          setErrors({});
        } catch (err2) {
          console.log(err2.response?.data);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const [processing, setProcessing] = useState(false);

  // ── scroll-to-error (esp. mobile) ─────────
  const addressSectionRef = useRef(null);
  const emailInputRef = useRef(null);

  const scrollToField = (el, focusEl) => {
    if (!el) return;
    // Wait a tick so error text is painted before scrolling
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (focusEl?.focus) {
        setTimeout(() => focusEl.focus({ preventScroll: true }), 320);
      }
    });
  };

  const validateBeforePay = () => {
    // Address first (top of form)
    if (!selectedAddress) {
      setAddressError("Please add a delivery address to continue");
      scrollToField(addressSectionRef.current);
      return false;
    }
    setAddressError("");

    // Email is collected with the address — require it before placing order
    if (!email) {
      setEmailError("Email is required — please edit your address and add email");
      setAddressError("Please add an email in your delivery address");
      scrollToField(addressSectionRef.current);
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Enter a valid email address");
      setAddressError("Please update the email in your delivery address");
      scrollToField(addressSectionRef.current);
      return false;
    }
    setEmailError("");
    return true;
  };

  const trackInitiateCheckout = () => {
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
      coupon:
        COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : undefined,
      items,
    });
  };

  const trackCheckoutSteps = () => {
    const items = cartItems || [];
    const paymentType = paymentMethod === "online" ? "online" : "cod";

    // Required for GA4 Monetization → Checkout journey
    pushGaEcommerce("add_shipping_info", {
      currency: "INR",
      value: payableTotal,
      shipping_tier: "standard",
      coupon:
        COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : undefined,
      items,
    });
    pushGaEcommerce("add_payment_info", {
      currency: "INR",
      value: payableTotal,
      payment_type: paymentType,
      coupon:
        COUPON_APPLY_ENABLED && coupon.valid ? coupon.code : undefined,
      items,
    });
  };

  const handlePlaceOrder = async () => {
    if (!validateBeforePay()) return;
    if (!cartItems?.length) {
      alert("Your cart is empty. Please add items before placing an order.");
      return;
    }
    if (processing || orderSubmittingRef.current) return;
    setProcessing(true);
    trackInitiateCheckout();
    trackCheckoutSteps();

    try {
      const latestStock = await recheckStock();
      if (latestStock && !latestStock.ok) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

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

  const handleAddAddressClick = () => {
    if (selectedAddress) {
      setShowAddressModal(true);
      return;
    }
    openAddAddress();
    scrollToField(addressSectionRef.current);
  };

  const payButtonLabel =
    paymentMethod === "online" ? "Proceed to Payment" : "Place Order";
  const payButtonLoadingLabel =
    paymentMethod === "online"
      ? "Redirecting to Payment..."
      : "Placing Your Order...";

  // ── helpers ───────────────────────────────
  const RadioDot = ({ active }) => (
    <div className={`pay-radio${active ? " active" : ""}`}>
      {active && <div className="pay-radio-dot" />}
    </div>
  );

  return (
    <>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
      />
      <div className="checkout-page ">
        <div className="co-container">
          {/* TOPBAR */}
          <div className="co-topbar">
            <Link href="/" className="co-logo font-futura">
              DHIRAGO
            </Link>
            <div className="co-steps">
              <span>Cart</span>
              <span className="co-step-dot" />
              <span className="co-step-active">Checkout</span>
              <span className="co-step-dot active" />
              <span>Confirmation</span>
            </div>
          </div>

          {stockBlocked && (
            <div className="mb-6 border border-[#e5b4b4] bg-[#fdf3f3] px-4 py-3 text-[13px] leading-snug text-[#a12828]">
              <p className="font-medium">
                Some items in your bag are no longer available:
              </p>
              <ul className="mt-1.5 list-disc pl-5">
                {stockIssues.map((line) => (
                  <li key={`${line.product_id}-${line.size}`}>
                    {line.name}
                    {line.size ? ` (size ${line.size})` : ""} —{" "}
                    {line.missing || line.available <= 0
                      ? "out of stock"
                      : `only ${line.available} left`}
                  </li>
                ))}
              </ul>
              <Link href="/cart" className="mt-2 inline-block underline underline-offset-2">
                Update your bag to continue
              </Link>
            </div>
          )}

          <div className="co-grid">
            {/* ── LEFT COLUMN ── */}
            <div>
              {/* 1 — SHIPPING */}
              <div
                className="co-section"
                ref={addressSectionRef}
                id="checkout-address"
              >
                <div className="co-section-label">
                  <span className="co-section-num">1</span>
                  Delivery Address
                </div>

                {selectedAddress ? (
                  <div className="addr-display-card">
                    <p className="addr-display-name">{selectedAddress.name}</p>
                    <p className="addr-display-line">
                      {selectedAddress.address1}
                      {selectedAddress.address2
                        ? `, ${selectedAddress.address2}`
                        : ""}
                      , {selectedAddress.city}, {selectedAddress.state} –{" "}
                      {selectedAddress.pincode}
                    </p>
                    <p className="addr-display-line" style={{ marginTop: 6 }}>
                      📞 {selectedAddress.phone}
                    </p>
                    <p className="addr-display-line" style={{ marginTop: 4 }}>
                      ✉ {selectedAddress.email || email || "Email not added — tap Edit"}
                    </p>
                    {(emailError || (!(selectedAddress.email || email))) && (
                      <p className="fi-error" style={{ marginTop: 8 }}>
                        {emailError || "Please add an email to this address"}
                      </p>
                    )}
                    <div className="addr-card-actions">
                      <button
                        type="button"
                        className="addr-action-btn"
                        onClick={() => openEditAddress(selectedAddress)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="addr-action-btn addr-action-btn--primary"
                        onClick={() => setShowAddressModal(true)}
                      >
                        Change
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <button
                      className={`add-addr-btn${addressError ? " has-error" : ""}`}
                      onClick={openAddAddress}
                    >
                      + Add Delivery Address
                    </button>
                    {addressError && (
                      <p className="fi-error" style={{ marginTop: 8 }}>
                        {addressError}
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* 2 — PAYMENT */}
              <div className="co-section">
                <div className="co-section-label">
                  <span className="co-section-num">2</span>
                  Payment Method
                </div>
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    marginBottom: 16,
                    letterSpacing: ".3px",
                  }}
                >
                  All transactions are secured with 256-bit SSL encryption.
                </p>

                <div className="pay-block">
                  {/* Online */}
                  <button
                    className={`pay-row${paymentMethod === "online" ? " active" : ""}`}
                    onClick={() => {
                      setPaymentMethod("online");
                      localStorage.setItem("paymentMethod", "online");
                    }}
                  >
                    <RadioDot active={paymentMethod === "online"} />
                    <span className="pay-label">Razorpay — UPI, Cards</span>
                    <div className="pay-logos">
                      {["UPI", "VISA", "MC", "+12"].map((l) => (
                        <span key={l} className="pay-logo-tag">
                          {l}
                        </span>
                      ))}
                    </div>
                  </button>
                  {paymentMethod === "online" && (
                    <div className="pay-desc">
                      You will be redirected to Razorpay's secure gateway to
                      complete your purchase.
                    </div>
                  )}

                  <div className="pay-divider" />

                  {/* COD */}
                  <button
                    type="button"
                    className={`pay-row${paymentMethod === "cod" ? " active" : ""}`}
                    onClick={() => {
                      setPaymentMethod("cod");
                      localStorage.setItem("paymentMethod", "cod");
                    }}
                  >
                    <RadioDot active={paymentMethod === "cod"} />
                    <span className="pay-label">Cash on Delivery</span>
                    <span className="pay-logo-tag">+₹{COD_CHARGE}</span>
                  </button>
                  {paymentMethod === "cod" && (
                    <div className="pay-desc pay-desc-cod" role="status">
                      A Cash on Delivery fee of{" "}
                      <strong>₹{COD_CHARGE}</strong> will be added to your
                      order total. Please keep the exact amount ready at
                      delivery.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── RIGHT COLUMN (SUMMARY) ── */}
            <div className="summary-box">
              {COUPON_APPLY_ENABLED ? (
                <div className="co-promo">
                  <div className="co-coupon-card">
                    <div className="co-coupon-card-main">
                      <span className="co-coupon-badge" aria-hidden>
                        <svg
                          width="22"
                          height="22"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        >
                          <path d="M12 2l1.4 2.8L16.5 5l-2.1 2.3.5 3.2L12 9.2 9.1 10.5l.5-3.2L7.5 5l3.1-.2L12 2z" />
                          <circle cx="12" cy="13.5" r="6.5" />
                          <path d="M10.2 15.2l3.6-3.6M10.2 11.6h.01M13.8 15.2h.01" />
                        </svg>
                      </span>

                      <div className="co-coupon-copy">
                        <p className="co-coupon-title">
                          {featuredApplied
                            ? `Saved ${formatINR(couponDiscount)} with '${featuredOffer.code}'`
                            : `Save ${formatINR(featuredOffer.discount || 0)} with '${featuredOffer.code}'`}
                        </p>
                        <button
                          type="button"
                          className="co-coupon-view-all"
                          onClick={() => setShowAllCoupons((v) => !v)}
                        >
                          {showAllCoupons ? "Hide coupons" : "View all coupons"}{" "}
                          <span aria-hidden>{showAllCoupons ? "▴" : "›"}</span>
                        </button>
                      </div>

                      <div
                        className={`co-coupon-apply-wrap${featuredApplyDisabled ? " is-disabled" : ""}`}
                      >
                        {featuredApplied ? (
                          <button
                            type="button"
                            className="co-coupon-apply is-remove"
                            onClick={removeCoupon}
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="co-coupon-apply"
                            onClick={() => applyCoupon(FEATURED_COUPON_CODE)}
                            disabled={featuredApplyDisabled}
                            aria-disabled={featuredApplyDisabled}
                            title={applyDisabledReason || undefined}
                          >
                            {couponLoading ? "…" : "Apply"}
                          </button>
                        )}
                        {featuredApplyDisabled && applyDisabledReason ? (
                          <span className="co-coupon-tooltip" role="tooltip">
                            {applyDisabledReason}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {showAllCoupons ? (
                      <div className="co-coupon-all">
                        <div className="co-coupon-all-row">
                          <div>
                            <p className="co-coupon-all-code">
                              {FEATURED_COUPON_CODE}
                            </p>
                            <p className="co-coupon-all-desc">
                              Extra 5% off on eligible orders
                            </p>
                          </div>
                          {featuredApplied ? (
                            <span className="co-coupon-all-status">Applied</span>
                          ) : featuredOffer.alreadyUsed ? (
                            <span className="co-coupon-all-status is-used">
                              Used
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="co-coupon-apply"
                              onClick={() => applyCoupon(FEATURED_COUPON_CODE)}
                              disabled={featuredApplyDisabled}
                            >
                              Apply
                            </button>
                          )}
                        </div>

                        <div
                          className={`co-promo-form${coupon.valid ? " is-applied" : ""}`}
                        >
                          <input
                            type="text"
                            className="co-promo-input"
                            value={couponInput}
                            onChange={(e) =>
                              setCouponInput(e.target.value.toUpperCase())
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                if (!coupon.valid) applyCoupon();
                              }
                            }}
                            placeholder="Enter coupon code"
                            disabled={coupon.valid || couponLoading}
                            aria-label="Promo code"
                            autoComplete="off"
                          />
                          {coupon.valid ? (
                            <button
                              type="button"
                              className="co-promo-action is-remove"
                              onClick={removeCoupon}
                            >
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="co-promo-action"
                              onClick={() => applyCoupon()}
                              disabled={
                                couponLoading || !couponInput.trim()
                              }
                            >
                              {couponLoading ? "Applying" : "Apply"}
                            </button>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {coupon.valid ? (
                    <div className="co-promo-applied">
                      <div className="co-promo-applied-meta">
                        <span className="co-promo-applied-code">
                          {coupon.code}
                        </span>
                        <span className="co-promo-applied-label">
                          {coupon.label || "Additional 5% off applied"}
                        </span>
                      </div>
                      <span className="co-promo-applied-save">
                        −{formatINR(couponDiscount)}
                      </span>
                    </div>
                  ) : coupon.message &&
                    !featuredOffer.alreadyUsed &&
                    coupon.message !== featuredOffer.message ? (
                    <p className="co-promo-hint is-error">{coupon.message}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="summary-header">
                <h2 className="summary-title">Order Summary</h2>
              </div>

              <div className="summary-items">
                <CheckoutItems />
              </div>

              <div className="price-details">
                <div className="price-row">
                  <span>MRP</span>
                  <span
                    style={{
                      color: savings > 0 ? "#888" : "var(--ink)",
                    }}
                  >
                    {formatINR(originalTotal)}
                  </span>
                </div>
                {savings > 0 && (
                  <div className="price-row">
                    <span>Discount</span>
                    <span className="free-badge">-{formatINR(savings)}</span>
                  </div>
                )}
                {firstOrderDiscount > 0 && (
                  <div className="price-row">
                    <span>{firstOrder.label || "First order 10% off"}</span>
                    <span className="free-badge">
                      -{formatINR(firstOrderDiscount)}
                    </span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="price-row">
                    <span>Coupon (DHIRAGO10)</span>
                    <span className="free-badge">
                      -{formatINR(couponDiscount)}
                    </span>
                  </div>
                )}
                <div className="price-row">
                  <span>Shipping</span>
                  <span className="free-badge">Free</span>
                </div>
                {codCharge > 0 && (
                  <div className="price-row price-row-cod">
                    <span>COD Charges</span>
                    <span>+{formatINR(codCharge)}</span>
                  </div>
                )}
                <div className="price-row-total">
                  <span>Total Payable</span>
                  <span className="total-figure">{formatINR(payableTotal)}</span>
                </div>
              </div>

              <div className="cta-area co-desktop-cta">
                <button
                  className="btn-primary"
                  disabled={processing || stockBlocked}
                  onClick={handlePlaceOrder}
                >
                  {processing ? (
                    <span className="co-processing">
                      <span className="co-spinner" />
                      <span>{payButtonLoadingLabel}</span>
                    </span>
                  ) : (
                    payButtonLabel
                  )}
                </button>

                <Link href="/" className="btn-secondary">
                  Continue Shopping
                </Link>

                <div className="secure-note">
                  <svg
                    width="10"
                    height="13"
                    viewBox="0 0 10 13"
                    fill="none"
                    aria-hidden="true"
                  >
                    <rect
                      x="0.75"
                      y="5"
                      width="8.5"
                      height="7.5"
                      rx="1.5"
                      stroke="currentColor"
                      strokeWidth="1"
                    />
                    <path
                      d="M3.5 5V3.5a1.5 1.5 0 0 1 3 0V5"
                      stroke="currentColor"
                      strokeWidth="1"
                    />
                  </svg>
                  Secured by SSL encryption
                </div>
              </div>
            </div>
          </div>

          {/* BACK LINK */}
          <Link href="/cart" className="co-back">
            ← Back to Cart
          </Link>
        </div>

        {/* Mobile sticky checkout bar — stays visible while scrolling address/email */}
        <div className="co-mobile-bar" aria-label="Checkout actions">
          <div className="co-mobile-bar-inner">
            <div className="co-mobile-bar-total">
              <span className="co-mobile-bar-label">Total Payable</span>
              <span className="co-mobile-bar-amount">
                {formatINR(payableTotal)}
              </span>
            </div>
            <div className="co-mobile-bar-actions">
              <button
                type="button"
                className="co-mobile-bar-secondary"
                onClick={handleAddAddressClick}
              >
                {selectedAddress ? "Change Address" : "Add Address"}
              </button>
              <button
                type="button"
                className="co-mobile-bar-primary"
                disabled={processing || stockBlocked}
                onClick={handlePlaceOrder}
              >
                {processing ? (
                  <span className="co-processing">
                    <span className="co-spinner" />
                  </span>
                ) : (
                  payButtonLabel
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ── ADDRESS SELECT MODAL ── */}
        {showAddressModal && (
          <div
            className="co-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowAddressModal(false);
            }}
          >
            <div className="co-modal">
              <div className="co-modal-head">
                <h2 className="co-modal-title">Select Address</h2>
                <button
                  className="co-close-btn"
                  onClick={() => setShowAddressModal(false)}
                >
                  ✕
                </button>
              </div>

              <div className="addr-list">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`addr-option${selectedAddress?.id === addr.id ? " selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="addr-option-main"
                      onClick={() => {
                        setSelectedAddress(addr);
                        syncEmailFromAddress(addr);
                        setShowAddressModal(false);
                      }}
                    >
                      <p className="addr-option-name">{addr.name}</p>
                      <p className="addr-option-line">
                        {addr.address1}, {addr.city} – {addr.pincode}
                      </p>
                      <p className="addr-option-line" style={{ marginTop: 4 }}>
                        📞 {addr.phone}
                      </p>
                    </button>
                    <button
                      type="button"
                      className="addr-option-edit"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditAddress(addr);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>

              <button className="add-addr-btn" onClick={openAddAddress}>
                + Add New Address
              </button>
            </div>
          </div>
        )}

        {/* ── ADD / EDIT ADDRESS MODAL ── */}
        {showAddModal && (
          <div
            className="co-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setShowAddModal(false);
                setEditingAddress(null);
              }
            }}
          >
            <div className="co-modal">
              <div className="co-modal-head">
                <h2 className="co-modal-title">
                  {editingAddress ? "Edit Address" : "New Address"}
                </h2>
                <button
                  className="co-close-btn"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingAddress(null);
                  }}
                >
                  ✕
                </button>
              </div>

              <div className="co-form-grid">
                <FloatInput
                  label="Full Name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  error={errors.name}
                />
                <FloatInput
                  label="Phone Number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  error={errors.phone}
                  maxLength={10}
                />
                <FloatInput
                  id="checkout-email-input"
                  inputRef={emailInputRef}
                  label="Email Address"
                  type="email"
                  value={form.email}
                  onChange={(e) =>
                    setForm({ ...form, email: e.target.value })
                  }
                  error={errors.email}
                />

                <FloatInput
                  label="House / Flat / Building"
                  value={form.address1}
                  onChange={(e) =>
                    setForm({ ...form, address1: e.target.value })
                  }
                  error={errors.address1}
                />

                <AddressAutocomplete
                  key={editingAddress?.id || "new"}
                  label="Street / Landmark"
                  value={form.address2}
                  onChange={(val) =>
                    setForm((prev) => ({ ...prev, address2: val }))
                  }
                  setForm={setForm}
                />

                <div className="co-form-row">
                  <FloatInput
                    label="City"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    error={errors.city}
                  />
                  <FloatInput
                    label="State"
                    value={form.state}
                    onChange={(e) =>
                      setForm({ ...form, state: e.target.value })
                    }
                    error={errors.state}
                  />
                </div>

                <FloatInput
                  label="Pincode"
                  value={form.pincode}
                  onChange={(e) =>
                    setForm({ ...form, pincode: e.target.value })
                  }
                  error={errors.pincode}
                  maxLength={6}
                />

                <div>
                  <p
                    style={{
                      fontSize: 10,
                      letterSpacing: "2px",
                      textTransform: "uppercase",
                      color: "var(--muted)",
                      marginBottom: 10,
                    }}
                  >
                    Save As
                  </p>
                  <div className="co-type-btns">
                    {["home", "office"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`co-type-btn${form.type === t ? " active" : ""}`}
                        onClick={() => setForm({ ...form, type: t })}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="co-checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) =>
                      setForm({ ...form, is_default: e.target.checked })
                    }
                  />
                  Set as default address
                </label>

                <button
                  className="co-save-btn"
                  disabled={loading}
                  onClick={handleSaveAddress}
                >
                  {loading
                    ? "Saving…"
                    : editingAddress
                      ? "Update Address"
                      : "Save Address"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default CheckoutPage;
