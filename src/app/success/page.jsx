"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import API from "../../lib/api";
import { CheckCircle } from "lucide-react";
import confetti from "canvas-confetti";
import { useRouter } from "next/navigation";
import {
  purchaseOrderNumber,
  readPendingPurchase,
  trackPurchase,
} from "../../lib/trackPurchase";

const REDIRECT_MS = 2500;
const ACCOUNT_ORDERS_HREF = "/account?tab=orders";

export default function SuccessPage() {
  const router = useRouter();
  const [order, setOrder] = useState(() => {
    if (typeof window === "undefined") return null;
    return readPendingPurchase();
  });
  const [loading, setLoading] = useState(() => {
    if (typeof window === "undefined") return true;
    return !purchaseOrderNumber(readPendingPurchase());
  });
  const [secondsLeft, setSecondsLeft] = useState(
    Math.ceil(REDIRECT_MS / 1000),
  );

  useEffect(() => {
    confetti({ particleCount: 120, spread: 70 });

    const fetchOrder = async () => {
      // Prefer pending checkout payload so thank-you shows immediately.
      const pending = readPendingPurchase();
      const pendingNumber = purchaseOrderNumber(pending);

      if (pendingNumber) {
        setOrder(pending);
        setLoading(false);
        trackPurchase(pending).catch(() => {});
      }

      try {
        const res = await API.get("/orders/latest");
        const latest = res.data?.order || null;
        const latestNumber = purchaseOrderNumber(latest);

        if (pendingNumber && latestNumber && pendingNumber === latestNumber) {
          const merged = {
            ...pending,
            ...latest,
            order_number: latestNumber,
            items: latest.items || pending.items || [],
            total_amount:
              latest.total_amount ?? pending.total_amount ?? pending.value,
          };
          setOrder(merged);
          await trackPurchase(merged);
        } else if (!pendingNumber && latest) {
          // Show confirmation UI if API has an order, but do not track analytics
          // without a pending checkout payload for this session.
          setOrder(latest);
        }
      } catch (err) {
        console.log(err);
        if (pendingNumber) {
          setOrder((prev) => prev || pending);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading || !order) return;

    const started = Date.now();
    const tick = setInterval(() => {
      const left = Math.max(
        0,
        Math.ceil((REDIRECT_MS - (Date.now() - started)) / 1000),
      );
      setSecondsLeft(left);
    }, 250);

    const timer = setTimeout(() => {
      router.replace(ACCOUNT_ORDERS_HREF);
    }, REDIRECT_MS);

    return () => {
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [router, loading, order]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white px-4">
        <p className="text-gray-500 text-sm">Confirming your order…</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="text-center mt-20">
        <p>No recent order found</p>
        <Link href="/" className="text-blue-500 underline">
          Go to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-4">
      <div className="w-full max-w-md text-center">
        <div className="flex justify-center mb-6">
          <div className="bg-green-100 p-5 rounded-full">
            <CheckCircle className="text-green-600 w-14 h-14" />
          </div>
        </div>

        <h1 className="text-2xl font-semibold text-gray-900 mb-2">
          Thank You for Your Order
        </h1>

        <p className="text-gray-500 text-sm mb-6">
          Your order has been placed successfully
        </p>

        <div className="border rounded-2xl p-5 shadow-sm text-left mb-6">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-500">Order ID</span>
            <span className="font-medium">
              {order.order_number || order.id}
            </span>
          </div>

          {order.sub_total != null && Number(order.coupon) > 0 && (
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-500">Subtotal</span>
              <span className="font-medium">
                ₹{Number(order.sub_total).toLocaleString("en-IN")}
              </span>
            </div>
          )}

          {Number(order.coupon) > 0 && (
            <div className="flex justify-between text-sm mb-2 text-emerald-700">
              <span>
                Coupon Discount
                {order.coupon_code ? ` (${order.coupon_code})` : ""}
              </span>
              <span className="font-medium">
                -₹{Number(order.coupon).toLocaleString("en-IN")}
              </span>
            </div>
          )}

          {Number(order.cod_charge) > 0 && (
            <div className="flex justify-between text-sm mb-2">
              <span className="text-gray-500">COD Charges</span>
              <span className="font-medium">
                ₹{Number(order.cod_charge).toLocaleString("en-IN")}
              </span>
            </div>
          )}

          <div className="flex justify-between text-sm mb-2">
            <span className="text-gray-500">Total Amount</span>
            <span className="font-medium">
              ₹{Number(order.total_amount).toLocaleString("en-IN")}
            </span>
          </div>

          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Payment</span>
            <span className="font-medium capitalize">
              {order.payment_method === "cod"
                ? "Cash on Delivery"
                : order.payment_method}
            </span>
          </div>
        </div>

        <Link
          href={ACCOUNT_ORDERS_HREF}
          className="block w-full bg-black text-white py-3 rounded-xl text-sm font-medium hover:bg-gray-900 transition"
        >
          View My Orders
        </Link>

        <p className="text-xs text-gray-400 mt-4">
          Redirecting to your orders in {secondsLeft} second
          {secondsLeft === 1 ? "" : "s"}...
        </p>
      </div>
    </div>
  );
}
