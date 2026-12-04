import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';
import { formatCurrency } from '../../utils/formatters';

export function AdminCustomersPage() {
  const { activeRestaurantParam } = useAdminAuth();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (activeRestaurantParam) params.set('restaurantId', activeRestaurantParam);
    const qs = params.toString() ? `?${params.toString()}` : '';
    apiRequest(`/api/admin/customers${qs}`)
      .then((d) => setCustomers(d.customers || []))
      .catch(() => {});
  }, [search, activeRestaurantParam]);

  const inspectCustomer = async (cust) => {
    setSelectedCustomer(cust);
    const rq = activeRestaurantParam
      ? `?restaurantId=${encodeURIComponent(activeRestaurantParam)}`
      : '';
    const data = await apiRequest(`/api/admin/customers/${cust.id}/orders${rq}`);
    setOrders(data.orders || []);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customer Management"
        subtitle="Search registered customers and view order totals. MPIN hashes and auth secrets are never exposed."
      />

      <Card padding="p-4">
        <Input
          placeholder="Search by customer name, mobile, or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          leftIcon={Search}
        />
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-3">
          {customers.map((c) => (
            <Card key={c.id} padding="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-[#171717]">{c.fullName}</h2>
                  <p className="text-xs text-[#5C554E]">
                    {c.mobile || 'No mobile'} • {c.email || 'No email'}
                  </p>
                  <p className="text-[11px] text-[#5C554E] mt-0.5">
                    Joined: {c.createdAt}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right text-xs">
                    <p className="font-bold text-[#171717]">{c.totalOrders} orders</p>
                    <p className="font-bold text-[#D71920]">
                      {formatCurrency(c.totalSpending)}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => inspectCustomer(c)}>
                    Orders
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="lg:col-span-5">
          {selectedCustomer ? (
            <Card padding="p-6" className="space-y-4">
              <h2 className="font-display text-lg font-extrabold">
                {selectedCustomer.fullName} — Order History
              </h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#5C554E]">No orders yet.</p>
              ) : (
                <ul className="divide-y divide-[#171717]/8 text-sm">
                  {orders.map((o) => (
                    <li key={o.id} className="py-2.5 flex justify-between items-center">
                      <div>
                        <p className="font-mono font-bold text-xs">{o.order_code}</p>
                        <p className="text-xs text-[#5C554E]">{o.istFormattedTime}</p>
                      </div>
                      <div className="text-right">
                        <Badge tone="gold">{o.order_status}</Badge>
                        <p className="font-bold mt-1">{formatCurrency(o.total_amount)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : (
            <Card padding="p-6" className="text-sm text-[#5C554E] text-center">
              Select a customer to view their order history.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
