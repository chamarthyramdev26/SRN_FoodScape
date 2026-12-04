import { useCallback, useEffect, useState } from 'react';
import { Edit3, Eye, EyeOff, Search, Star, Trash2 } from 'lucide-react';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PageHeader } from '../../components/layout/PageHeader';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { apiRequest } from '../../services/apiClient';

export function AdminReviewsPage() {
  const { activeRestaurantParam } = useAdminAuth();
  const [reviews, setReviews] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    if (activeRestaurantParam) params.set('restaurantId', activeRestaurantParam);
    const data = await apiRequest(`/api/admin/reviews?${params.toString()}`);
    setReviews(data.reviews || []);
  }, [statusFilter, search, activeRestaurantParam]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  const moderate = async (id, body) => {
    await apiRequest(`/api/admin/reviews/${id}`, { method: 'PATCH', body });
    await load();
  };

  const handleEdit = async (rev) => {
    const nextText = window.prompt('Edit review text (edit history is logged):', rev.review_text || '');
    if (nextText === null) return;
    await moderate(rev.id, { reviewText: nextText });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review permanently?')) return;
    await apiRequest(`/api/admin/reviews/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reviews Moderation"
        subtitle="Approve, hide, edit (with history), or delete customer feedback. Only approved reviews appear on the storefront."
      />

      <Card padding="p-4" className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex-1 max-w-md">
          <Input
            placeholder="Search reviews..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={Search}
          />
        </div>
        <div className="flex gap-1.5">
          {['ALL', 'APPROVED', 'PENDING', 'HIDDEN'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={[
                'rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer',
                statusFilter === st ? 'bg-[#D71920] text-white' : 'bg-[#F7F0E5]',
              ].join(' ')}
            >
              {st}
            </button>
          ))}
        </div>
      </Card>

      <div className="space-y-3">
        {reviews.map((r) => (
          <Card key={r.id} padding="p-5" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[#E9B84C] font-bold text-sm">
                  <Star className="h-4 w-4 fill-current" /> {r.rating}/5
                </span>
                <span className="font-bold text-sm">{r.display_name}</span>
                <Badge tone={r.status === 'APPROVED' ? 'veg' : 'gold'}>{r.status}</Badge>
              </div>
              <span className="text-xs text-[#5C554E]">{r.istCreatedAt}</span>
            </div>
            <p className="text-sm text-[#171717]">{r.review_text || '(No text)'}</p>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#171717]/8">
              <Button size="sm" variant="secondary" onClick={() => moderate(r.id, { status: 'APPROVED' })}>
                <Eye className="h-3.5 w-3.5" /> Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => moderate(r.id, { status: 'HIDDEN' })}>
                <EyeOff className="h-3.5 w-3.5" /> Hide
              </Button>
              <Button size="sm" variant="ghost" onClick={() => handleEdit(r)}>
                <Edit3 className="h-3.5 w-3.5" /> Edit Text
              </Button>
              <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)}>
                <Trash2 className="h-3.5 w-3.5 text-[#D71920]" /> Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
