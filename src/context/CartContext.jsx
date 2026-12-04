import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const GUEST_CART_KEY = 'srn_guest_cart_v2';

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  try {
    localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState(() => readGuestCart());
  const [cartLoading, setCartLoading] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);

  const hydrateFromServer = useCallback(async () => {
    setCartLoading(true);
    try {
      const guestItems = readGuestCart();
      if (guestItems.length > 0) {
        const synced = await apiRequest('/api/cart', {
          method: 'PUT',
          body: {
            items: guestItems.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              selectedAddonIds: (i.selectedAddons || []).map((a) => a.id),
            })),
          },
        });
        writeGuestCart([]);
        setItems(synced.items || []);
      } else {
        const data = await apiRequest('/api/cart');
        setItems(data.items || []);
      }
    } catch {
      // Keep current state if backend is unreachable
    } finally {
      setCartLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      hydrateFromServer();
    }
  }, [isAuthenticated, hydrateFromServer]);

  const addItem = async (product, quantity = 1, selectedAddons = []) => {
    const selectedAddonIds = selectedAddons.map((a) => a.id);
    const existingRestId = items.find((i) => i.restaurantId)?.restaurantId || null;
    const incomingRestId = product.restaurantId || null;
    let replaceCart = false;

    if (existingRestId && incomingRestId && existingRestId !== incomingRestId) {
      const ok = window.confirm(
        'Your cart contains items from another restaurant. Clear your current cart and add this item instead?'
      );
      if (!ok) return;
      replaceCart = true;
    }

    if (isAuthenticated) {
      try {
        const data = await apiRequest('/api/cart/items', {
          method: 'POST',
          body: {
            productId: product.id,
            quantity,
            selectedAddonIds,
            replaceCart,
          },
        });
        setItems(data.items || []);
        return;
      } catch (err) {
        if (err.status === 409 && err.data?.code === 'RESTAURANT_CONFLICT' && !replaceCart) {
          const ok = window.confirm(
            'Your cart contains items from another restaurant. Clear your current cart and add this item instead?'
          );
          if (!ok) return;
          const retryData = await apiRequest('/api/cart/items', {
            method: 'POST',
            body: {
              productId: product.id,
              quantity,
              selectedAddonIds,
              replaceCart: true,
            },
          });
          setItems(retryData.items || []);
          return;
        }
        throw err;
      }
    }

    const addonKey = [...selectedAddonIds].sort().join(',');
    const cartItemId = `${product.id}__${addonKey}`;
    const addonsTotal = selectedAddons.reduce((sum, a) => sum + Number(a.price || 0), 0);
    const unitPrice = Number(product.price) + addonsTotal;

    setItems((prev) => {
      const base = replaceCart ? [] : prev;
      const existing = base.find((item) => item.cartItemId === cartItemId);
      const next = existing
        ? base.map((item) =>
            item.cartItemId === cartItemId
              ? { ...item, quantity: item.quantity + quantity }
              : item
          )
        : [
            ...base,
            {
              cartItemId,
              productId: product.id,
              restaurantId: incomingRestId,
              name: product.name,
              category: product.category,
              isVeg: product.isVeg,
              basePrice: Number(product.price),
              unitPrice,
              quantity,
              selectedAddons,
              palette: product.palette,
              imageUrl: product.imageUrl || null,
              prepTime: product.prepTime,
            },
          ];
      writeGuestCart(next);
      return next;
    });
  };

  const updateQuantity = async (cartItemOrId, nextQuantity) => {
    if (isAuthenticated) {
      const target = items.find(
        (i) => i.id === cartItemOrId || i.cartItemId === cartItemOrId
      );
      if (!target?.id) return;
      const data = await apiRequest(`/api/cart/items/${target.id}`, {
        method: 'PATCH',
        body: { quantity: Math.max(0, nextQuantity) },
      });
      setItems(data.items || []);
      return;
    }

    if (nextQuantity <= 0) {
      await removeItem(cartItemOrId);
      return;
    }

    setItems((prev) => {
      const next = prev.map((item) =>
        item.cartItemId === cartItemOrId ? { ...item, quantity: nextQuantity } : item
      );
      writeGuestCart(next);
      return next;
    });
  };

  const removeItem = async (cartItemOrId) => {
    if (isAuthenticated) {
      await updateQuantity(cartItemOrId, 0);
      return;
    }

    setItems((prev) => {
      const next = prev.filter((item) => item.cartItemId !== cartItemOrId);
      writeGuestCart(next);
      return next;
    });
  };

  const clearCart = async () => {
    if (isAuthenticated) {
      try {
        await apiRequest('/api/cart', { method: 'DELETE' });
      } catch {
        // Ignore if already cleared by create_order_atomic
      }
    }
    writeGuestCart([]);
    setItems([]);
  };

  const summary = useMemo(() => {
    const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const estimatedPrepMins = items.reduce(
      (max, item) => Math.max(max, item.prepTime || 10),
      0
    );
    return {
      totalItems,
      subtotal,
      estimatedPrepMins,
    };
  }, [items]);

  const value = {
    items,
    cartLoading,
    ...summary,
    lastOrder,
    setLastOrder,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    hydrateFromServer,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
