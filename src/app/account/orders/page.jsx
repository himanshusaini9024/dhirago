"use client";
import { useSelector, useDispatch } from "react-redux";

import { useEffect, useState } from "react";
import API from "../../../lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, Circle, ChevronDown } from "lucide-react";
import OrderDetailsUI from "../../../components/orders";
import OrderExceptionBanner from "../../../components/orders/OrderExceptionBanner";
import {
  EXCEPTION_TONE_CLASSES,
  ORDER_STEPS,
  getOrderException,
  getStepIndex,
} from "../../../lib/orderStatus";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Josefin_Sans } from "next/font/google";

const josefin = Josefin_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const IMGURL = process.env.NEXT_PUBLIC_IMG_URL;

const getSteps = (status) => {
  const currentIndex = getStepIndex(status);

  return ORDER_STEPS.map((step, index) => ({
    ...step,
    completed: index <= currentIndex,
  }));
};

// Eligibility is based on the ACTUAL delivery date (delivered_at) whenever
// the backend has recorded one. expected_delivery_date is only an estimate
// and is used as a fallback for older orders that predate this field.
const canReturnOrder = (order) => {
  if (order.status !== "delivered" && order.status !== "partially_refunded") {
    return false;
  }

  const deliveredDateRaw = order.delivered_at || order.expected_delivery_date;
  if (!deliveredDateRaw) return false;

  const deliveredDate = new Date(deliveredDateRaw);
  const today = new Date();

  const diffDays = Math.floor(
    (today - deliveredDate) / (1000 * 60 * 60 * 24),
  );

  // Keep window aligned with backend (7 days); UI previously said 5.
  return diffDays >= 0 && diffDays <= 7;
};

/** All return requests on an order (supports partial / multi-item returns). */
const getOrderReturns = (order) => {
  if (Array.isArray(order.return_requests) && order.return_requests.length) {
    return order.return_requests;
  }
  if (order.return_request) return [order.return_request];
  return [];
};

const getItemReturn = (order, itemId) =>
  getOrderReturns(order).find(
    (r) =>
      Number(r.order_item_id) === Number(itemId) && r.status !== "rejected",
  );

const statusLabel = (status, type = "return") => {
  const kind = type === "exchange" ? "Exchange" : "Return";
  const map = {
    pending: `${kind} Request Sent`,
    approved: `${kind} Approved`,
    pickup_scheduled: "Reverse pickup scheduled",
    picked_up: `${kind} Picked Up`,
    delivered: `${kind} Received by Warehouse`,
    replacement_created: "Replacement Order Created",
    refunded: "Refund Processed",
    rejected: `${kind} Rejected`,
    pickup_failed: `${kind} Failed`,
  };
  return map[status] || status;
};

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const userdata = useSelector((state) => state.auth.user);

  const customer_id = userdata?.customer_id;
  const router = useRouter();

  useEffect(() => {
    if (customer_id) {
      fetchOrders();
    }
  }, [customer_id]);

  const fetchOrders = async () => {
    if (!customer_id) return;

    try {
      setLoading(true);
      // customer_id is derived server-side from the authenticated session —
      // it no longer needs to (and shouldn't) be sent as a query param.
      const res = await API.get("/orders");
      setOrders(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleReorder = async (order) => {
    try {
      await API.post("/reorder", { order_id: order.id });
      alert("Added to cart!");
    } catch (err) {
      console.error(err);
    }
  };

  const goToReturnFlow = (order, item, type) => {
    const pay =
      String(order.payment_method || "").toLowerCase() === "cod" ? "cod" : "online";
    router.push(
      `/return/${order.order_number}?type=${type}&item=${item.id}&pay=${pay}`,
    );
  };

  return (
    <div
      className={`min-h-screen font-futura bg-gradient-to-br from-[#f8fafc] via-white to-[#eef2f7] py-8 md:py-12 px-4 md:px-10 ${josefin.className} `}
    >
      <div className="max-w-6xl mx-auto">
        {/* Heading */}
        <div className="mb-10 md:mb-16 flex items-center justify-between gap-4">
          <h1 className="text-2xl md:text-2xl  font-medium tracking-tight">
            My Orders
          </h1>

          <Link href="/return/track-order">
            <button className="border border-black px-4 md:px-8 py-3 md:py-4 uppercase tracking-[2px] md:tracking-[3px] text-xs hover:bg-black hover:text-white transition-all duration-300 whitespace-nowrap">
              Track Order
            </button>
          </Link>
        </div>

        {/* Skeleton */}
        {loading && (
          <div className="space-y-6 animate-pulse">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-3xl p-6 md:p-8 shadow-sm"
              >
                <div className="h-4 w-32 bg-gray-200 rounded mb-4" />
                <div className="h-6 w-48 bg-gray-200 rounded mb-6" />
                <div className="h-20 bg-gray-100 rounded" />
              </div>
            ))}
          </div>
        )}

        {/* Orders */}
        <div className="space-y-6 md:space-y-10">
          {!loading &&
            orders.map((order, i) => {
              const steps = getSteps(order.status);
              const exception = getOrderException(order);
              const isOpen = openId === order.id;
              const orderReturns = getOrderReturns(order);
              const deliveredLabel = order.delivered_at
                ? new Date(order.delivered_at)
                : order.expected_delivery_date
                  ? new Date(order.expected_delivery_date)
                  : null;

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 50 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <motion.div
                    whileHover={{ y: -4 }}
                    className="bg-white/80 backdrop-blur-xl border border-gray-200 rounded-xs shadow-sm hover:shadow-2xl overflow-hidden"
                  >
                    {/* Header */}
                    <div
                      onClick={() => setOpenId(isOpen ? null : order.id)}
                      className="cursor-pointer p-5 md:p-8 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-0 sm:justify-between hover:bg-gray-50"
                    >
                      <div className="flex justify-between sm:block">
                        <div>
                          <p className="text-xs text-gray-400">ORDER-ID</p>
                          <p className="text-base md:text-lg font-medium">
                            #{order.order_number}
                          </p>
                          {order.order_type === "exchange" && (
                            <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                              Exchange order
                              {order.parent_order?.order_number
                                ? ` · from #${order.parent_order.order_number}`
                                : ""}
                            </span>
                          )}
                        </div>
                        <div className="sm:hidden text-right">
                          <p className="text-xs text-gray-400">TOTAL</p>
                          <p className="text-lg font-semibold">
                            ₹{Number(order.total_amount).toLocaleString("en-IN")}
                          </p>
                          {Number(order.coupon) > 0 && (
                            <p className="text-[11px] text-emerald-700">
                              Coupon: -₹{Number(order.coupon).toLocaleString("en-IN")}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="hidden sm:block">
                        <p className="text-xs text-gray-400">TOTAL</p>
                        <p className="text-xl font-medium">
                          ₹{Number(order.total_amount).toLocaleString("en-IN")}
                        </p>
                        {Number(order.coupon) > 0 && (
                          <p className="text-xs text-emerald-700">
                            Coupon: -₹{Number(order.coupon).toLocaleString("en-IN")}
                          </p>
                        )}
                      </div>

                      {/* Status Badge */}
                      <div>
                        {exception ? (
                          <div
                            className={`inline-flex items-center rounded-2xl border px-3 md:px-4 py-2 md:py-3 ${EXCEPTION_TONE_CLASSES[exception.tone]}`}
                          >
                            <p className="text-xs font-semibold uppercase tracking-wide">
                              {exception.title}
                            </p>
                          </div>
                        ) : order.status === "delivered" && deliveredLabel ? (
                          <div className="inline-flex items-center gap-2 md:gap-3 rounded-2xl border border-green-200 bg-green-50 px-3 md:px-4 py-2 md:py-3">
                            <div className="flex h-8 w-8 md:h-10 md:w-10 items-center justify-center rounded-full bg-green-100 shrink-0">
                              <CheckCircle className="h-4 w-4 md:h-5 md:w-5 text-green-600" />
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-green-700 uppercase tracking-wide">
                                Order Delivered
                              </p>
                              <p className="text-xs text-green-600">
                                Delivered on{" "}
                                <span className="font-medium">
                                  {deliveredLabel.toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                  })}
                                </span>
                              </p>
                            </div>
                          </div>
                        ) : order.status === "delivered" ? (
                          <div className="inline-flex items-center gap-2 md:gap-3 rounded-2xl border border-green-200 bg-green-50 px-3 md:px-4 py-2 md:py-3">
                            <CheckCircle className="h-4 w-4 md:h-5 md:w-5 text-green-600" />
                            <p className="text-xs font-semibold text-green-700 uppercase tracking-wide">
                              Order Delivered
                            </p>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2 md:gap-3 rounded-2xl border border-gray-200 bg-gray-50 px-3 md:px-4 py-2 md:py-3">
                            <div className="flex h-8 w-8 md:h-10 md:w-10 items-center justify-center rounded-full bg-black text-white shrink-0 text-base">
                              🚚
                            </div>
                            <div>
                              <p className="text-xs font-medium text-black uppercase tracking-wide">
                                Estimated Delivery
                              </p>
                              <p className="text-xs text-gray-600">
                                {(() => {
                                  let deliveryDate =
                                    order.expected_delivery_date
                                      ? new Date(order.expected_delivery_date)
                                      : new Date(
                                          new Date(order.created_at).setDate(
                                            new Date(
                                              order.created_at,
                                            ).getDate() + 5,
                                          ),
                                        );
                                  return (
                                    <>
                                      Expected by{" "}
                                      <span className="font-medium text-black">
                                        {deliveryDate.toLocaleDateString(
                                          "en-IN",
                                          {
                                            day: "numeric",
                                            month: "long",
                                            year: "numeric",
                                          },
                                        )}
                                      </span>
                                    </>
                                  );
                                })()}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      <motion.div
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        className="hidden sm:block"
                      >
                        <ChevronDown />
                      </motion.div>
                      <motion.div
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        className="sm:hidden self-end"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </motion.div>
                    </div>

                    {/* Expand */}
                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="border-t overflow-hidden"
                        >
                          <OrderExceptionBanner
                            order={order}
                            className="mx-4 md:mx-8 mt-5"
                          />

                          {/* Timeline */}
                          <div className="px-4 md:px-8 py-5 md:py-6 flex justify-between items-start overflow-x-auto">
                            {steps.map((step, idx) => (
                              <div
                                key={idx}
                                className="text-center flex-1 min-w-0 px-1"
                              >
                                {step.completed ? (
                                  <CheckCircle className="mx-auto text-blue-600 w-5 h-5" />
                                ) : (
                                  <Circle className="mx-auto text-gray-300 w-5 h-5" />
                                )}
                                <p className="text-[10px] md:text-xs mt-1 leading-tight hidden sm:block">
                                  {step.label}
                                </p>
                              </div>
                            ))}
                          </div>

                          {/* Items — each product can be returned separately
                              (e.g. buy 2, return only 1). */}
                          <div className="px-4 md:px-8 pb-6 md:pb-8 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                            {order.items?.map((item) => {
                              const itemReturn = getItemReturn(order, item.id);

                              return (
                                <motion.div
                                  key={item.id}
                                  whileHover={{ scale: 1.02 }}
                                  className="flex flex-col gap-3 bg-white border rounded-2xl p-3 md:p-4 shadow-sm"
                                >
                                  <div className="flex gap-3 md:gap-4">
                                    <img
                                      src={
                                        item.image
                                          ? `${IMGURL}${item.image}`
                                          : "/images/placeholder.png"
                                      }
                                      className="w-20 h-24 md:w-24 md:h-28 object-cover rounded-xl shrink-0"
                                      alt={`Product ${item.product_id}`}
                                    />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium truncate">
                                        {item.name || `Product #${item.product_id}`}
                                      </p>
                                      <p className="text-xs text-gray-500 mt-1">
                                        Qty: {item.quantity}
                                        {item.size ? ` · Size ${item.size}` : ""}
                                      </p>
                                    </div>
                                    <p className="font-medium text-sm shrink-0">
                                      ₹{item.price}
                                    </p>
                                  </div>

                                  {itemReturn ? (
                                    <div className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2">
                                      <p className="text-[11px] uppercase tracking-[1.5px] text-gray-700 font-medium">
                                        {statusLabel(
                                          itemReturn.status,
                                          itemReturn.type,
                                        )}
                                      </p>
                                      {itemReturn.refund_amount != null &&
                                        itemReturn.status === "refunded" && (
                                          <p className="text-xs text-emerald-700 mt-1">
                                            Refund ₹{itemReturn.refund_amount}
                                            {itemReturn.refund_method ===
                                            "cod_manual"
                                              ? " (COD — paid manually)"
                                              : ""}
                                          </p>
                                        )}
                                    </div>
                                  ) : canReturnOrder(order) ? (
                                    <div className="flex gap-2">
                                      <button
                                        onClick={() =>
                                          goToReturnFlow(order, item, "return")
                                        }
                                        className="flex-1 h-9 rounded-full border border-black uppercase tracking-[1.5px] text-[10px] hover:bg-black hover:text-white transition-all duration-300"
                                      >
                                        Return
                                      </button>
                                      <button
                                        onClick={() =>
                                          goToReturnFlow(
                                            order,
                                            item,
                                            "exchange",
                                          )
                                        }
                                        className="flex-1 h-9 rounded-full border border-black uppercase tracking-[1.5px] text-[10px] hover:bg-yellow-500 hover:text-white transition-all duration-300"
                                      >
                                        Exchange
                                      </button>
                                    </div>
                                  ) : null}
                                </motion.div>
                              );
                            })}
                          </div>

                          {/* Footer */}
                          <div className="px-4 md:px-8 py-5 md:py-6 border-t flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                            <p className="text-xs text-gray-400">
                              {new Date(order.created_at).toLocaleDateString()}
                            </p>

                            <div className="flex flex-wrap items-center gap-3">
                              {orderReturns.length > 0 && (
                                <div className="px-4 h-10 rounded-full bg-amber-50 border border-amber-200 flex items-center gap-2">
                                  <div className="w-2 h-2 rounded-full bg-amber-500" />
                                  <span className="text-xs uppercase tracking-[2px] text-amber-700 font-medium">
                                    {orderReturns.length} return
                                    {orderReturns.length > 1 ? "s" : ""} on this
                                    order
                                  </span>
                                </div>
                              )}

                              <button
                                onClick={() => setSelectedOrder(order)}
                                className="h-10 md:h-12 px-5 md:px-7 rounded-xs bg-black text-white uppercase tracking-[2px] md:tracking-[3px] text-xs"
                              >
                                Details
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                </motion.div>
              );
            })}
        </div>

        {/* Empty */}
        {!loading && orders.length === 0 && (
          <div className="text-center py-24 md:py-32">
            <p className="text-gray-500">No orders yet</p>
          </div>
        )}

        {/* Modal */}
        <AnimatePresence>
          {selectedOrder && (
            <motion.div
              className="fixed inset-0 bg-black/40 flex items-end justify-center z-50"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              onClick={() => setSelectedOrder(null)}
            >
              <motion.div
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "100%", opacity: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 80,
                  damping: 18,
                  mass: 0.8,
                }}
                className="bg-white w-full max-w-5xl rounded-t-3xl p-5 md:p-6 md:mb-[8rem] max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base md:text-lg font-semibold">
                    Order #{selectedOrder.order_number}
                    {selectedOrder.order_type === "exchange" && (
                      <span className="ml-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                        Exchange order
                      </span>
                    )}
                  </h2>
                  <button
                    onClick={() => setSelectedOrder(null)}
                    className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors text-sm font-medium"
                  >
                    ✕
                  </button>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.4 }}
                >
                  <OrderDetailsUI
                    order={selectedOrder}
                    allowAddressEdit
                    onOrderUpdated={(updated) => {
                      setSelectedOrder(updated);
                      setOrders((prev) =>
                        prev.map((o) =>
                          o.id === updated.id ||
                          o.order_number === updated.order_number
                            ? { ...o, ...updated }
                            : o,
                        ),
                      );
                    }}
                  />
                </motion.div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}