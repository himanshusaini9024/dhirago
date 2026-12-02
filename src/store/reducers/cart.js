import { createSlice } from "@reduxjs/toolkit";
import {
  BYGONES_MAX_QTY,
  clampBygonesQuantity,
  isBygonesProduct,
} from "../../lib/bygones";

const initialState = {
  cartItems: [],
};

// ✅ helper to match exact product
const isSameItem = (a, b) =>
  a.id === b.id &&
  a.color === b.color &&
  a.size === b.size;

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {

    // ✅ ADD PRODUCT
    addProduct: (state, action) => {
      const { product, count } = action.payload;
      const addCount = Number(count) || 1;

      const existItem = state.cartItems.find((item) =>
        isSameItem(item, product)
      );

      if (existItem) {
        const nextQty = existItem.quantity + addCount;
        existItem.quantity = clampBygonesQuantity(existItem, nextQty);
        return;
      }

      // Bygones: never allow a second cart line for the same product id
      if (isBygonesProduct(product)) {
        const sameDesign = state.cartItems.find(
          (item) => String(item.id) === String(product.id),
        );
        if (sameDesign) {
          sameDesign.quantity = BYGONES_MAX_QTY;
          return;
        }
      }

      state.cartItems.push({
        ...product,
        quantity: clampBygonesQuantity(product, addCount),
      });
    },

    // ✅ REMOVE PRODUCT
    removeProduct: (state, action) => {
      const product = action.payload;

      state.cartItems = state.cartItems.filter(
        (item) => !isSameItem(item, product)
      );
    },

    // ✅ UPDATE QUANTITY
    setCount: (state, action) => {
      const { product, quantity } = action.payload;

      const item = state.cartItems.find((i) =>
        isSameItem(i, product)
      );

      if (item) {
        item.quantity = clampBygonesQuantity(
          item,
          Math.max(0, Number(quantity) || 0),
        );
        // Keep at least the clamped value; UI removes at 0 via removeProduct
        if (isBygonesProduct(item) && item.quantity > BYGONES_MAX_QTY) {
          item.quantity = BYGONES_MAX_QTY;
        }
      }
    },

    // ✅ CLEAR CART
    clearCart: (state) => {
      state.cartItems = [];
    },

    // ✅ SET FULL CART (for API/localStorage)
    setCart: (state, action) => {
      const items = Array.isArray(action.payload) ? action.payload : [];
      state.cartItems = items.map((item) => ({
        ...item,
        quantity: clampBygonesQuantity(item, Number(item.quantity) || 1),
      }));
    },
  },
});

export const {
  addProduct,
  removeProduct,
  setCount,
  setCart,
  clearCart,
} = cartSlice.actions;

export default cartSlice.reducer;