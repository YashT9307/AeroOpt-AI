
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../service/api';

import {
  ArrowLeft,
  Package,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Boxes,
  X,
  Pencil,
  Trash2,
  RefreshCw,
} from 'lucide-react';

interface InventoryItem {
  id: string;
  itemCode: string;
  name: string;
  category: string;
  quantity: number;
  minimumStock: number;
  location: string;
  status: 'Available' | 'Low Stock' | 'Out of Stock';
}

interface InventoryRecord {
  _id?: string;
  itemCode?: string;
  itemName?: string;
  category?: string;
  availableQuantity?: number;
  minimumThreshold?: number;
  storageLocation?: string;
}

type FormField = 'name' | 'category' | 'quantity' | 'minimumStock' | 'location';

const initialForm = {
  name: '',
  category: '',
  quantity: '',
  minimumStock: '',
  location: '',
};

function getStatus(quantity: number, minimumStock: number): InventoryItem['status'] {
  if (quantity <= 0) return 'Out of Stock';
  if (quantity <= minimumStock) return 'Low Stock';
  return 'Available';
}

function getRecords(responseData: any): InventoryRecord[] {
  const data = responseData?.data;

  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.records)) return data.records;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(responseData?.records)) return responseData.records;
  if (Array.isArray(responseData?.items)) return responseData.items;

  return [];
}

export default function Inventory() {
  const navigate = useNavigate();

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState(initialForm);
  const [justification, setJustification] = useState('');

  const loadInventory = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await api.get('/resources/inventory');
      const records = getRecords(response.data);

      const mappedItems: InventoryItem[] = records.map((record, index) => {
        const quantity = Number(record.availableQuantity ?? 0);
        const minimumStock = Number(record.minimumThreshold ?? 0);

        return {
          id: record._id || '',
          itemCode: record.itemCode || `INV-${index + 1}`,
          name: record.itemName || 'Unnamed Item',
          category: record.category || 'Uncategorized',
          quantity: Number.isFinite(quantity) ? quantity : 0,
          minimumStock: Number.isFinite(minimumStock) ? minimumStock : 0,
          location: record.storageLocation || '',
          status: getStatus(
            Number.isFinite(quantity) ? quantity : 0,
            Number.isFinite(minimumStock) ? minimumStock : 0
          ),
        };
      });

      setItems(mappedItems);
    } catch (err: any) {
      console.error('INVENTORY LOAD ERROR:', err);
      console.error('SERVER RESPONSE:', err.response?.data);

      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to load inventory records.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const available = items.filter(item => item.status === 'Available').length;
  const lowStock = items.filter(item => item.status === 'Low Stock').length;
  const outOfStock = items.filter(item => item.status === 'Out of Stock').length;

  const filteredItems = useMemo(() => {
    const searchText = search.toLowerCase();

    return items.filter(item => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchText) ||
        item.category.toLowerCase().includes(searchText) ||
        item.itemCode.toLowerCase().includes(searchText) ||
        item.location.toLowerCase().includes(searchText);

      const matchesFilter = filter === 'All' || item.status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [items, search, filter]);

  const openAddForm = () => {
    setEditingItem(null);
    setForm(initialForm);
    setJustification('');
    setError('');
    setSuccess('');
    setShowForm(true);
  };

  const openEditForm = (item: InventoryItem) => {
    setEditingItem(item);
    setForm({
      name: item.name,
      category: item.category,
      quantity: String(item.quantity),
      minimumStock: String(item.minimumStock),
      location: item.location,
    });
    setJustification('');
    setError('');
    setSuccess('');
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingItem(null);
    setForm(initialForm);
    setJustification('');
  };

  const handleSaveItem = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const quantity = Number(form.quantity);
    const minimumStock = Number(form.minimumStock);

    if (
      !form.name.trim() ||
      !form.category.trim() ||
      form.quantity.trim() === '' ||
      form.minimumStock.trim() === '' ||
      !Number.isInteger(quantity) ||
      !Number.isInteger(minimumStock) ||
      quantity < 0 ||
      minimumStock < 0
    ) {
      setError('Please enter valid inventory details. Quantities must be whole numbers.');
      return;
    }

    if (editingItem && justification.trim().length < 10) {
      setError('Please provide a justification of at least 10 characters.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      if (editingItem) {
        if (!editingItem.id) {
          setError('This record does not have a valid database ID.');
          return;
        }

        const payload = {
          itemName: form.name.trim(),
          category: form.category.trim(),
          availableQuantity: quantity,
          minimumThreshold: minimumStock,
          storageLocation: form.location.trim(),
          justification: justification.trim(),
        };

        await api.patch(
          `/resources/inventory/${editingItem.id}`,
          payload
        );

        setSuccess('Update submitted successfully for independent approval.');
      } else {
        const payload = {
          itemCode: `INV-${Date.now()}`,
          itemName: form.name.trim(),
          category: form.category.trim(),
          availableQuantity: quantity,
          allocatedQuantity: 0,
          minimumThreshold: minimumStock,
          storageLocation: form.location.trim(),
          unit: 'units',
          recordClassification: 'simulated',
        };

        await api.post('/resources/inventory', payload);

        setSuccess('Inventory item successfully added.');
      }

      setShowForm(false);
      setEditingItem(null);
      setForm(initialForm);
      setJustification('');

      await loadInventory();
    } catch (err: any) {
      console.error('INVENTORY SAVE ERROR:', err);
      console.error('SERVER RESPONSE:', err.response?.data);

      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to save inventory item. Check your permissions.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    if (!item.id) {
      setError('This record does not have a valid database ID.');
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${item.name}" (${item.itemCode})? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingId(item.id);
      setError('');
      setSuccess('');

      await api.delete(`/resources/inventory/${item.id}`);

      setSuccess(`Inventory item "${item.name}" deleted successfully.`);
      await loadInventory();
    } catch (err: any) {
      console.error('INVENTORY DELETE ERROR:', err);
      console.error('SERVER RESPONSE:', err.response?.data);

      setError(
        err.response?.data?.message ||
        err.message ||
        'Unable to delete inventory item. Check your permissions.'
      );
    } finally {
      setDeletingId('');
    }
  };

  const statCards = [
    {
      title: 'Total Items',
      value: items.length,
      icon: Boxes,
      color: 'text-sky-300',
    },
    {
      title: 'Available Stock',
      value: available,
      icon: CheckCircle2,
      color: 'text-emerald-300',
    },
    {
      title: 'Low Stock',
      value: lowStock,
      icon: AlertTriangle,
      color: 'text-amber-300',
    },
    {
      title: 'Out of Stock',
      value: outOfStock,
      icon: Package,
      color: 'text-rose-300',
    },
  ];

  const fields: { key: FormField; label: string; number: boolean }[] = [
    { key: 'name', label: 'Item Name', number: false },
    { key: 'category', label: 'Category', number: false },
    { key: 'quantity', label: 'Quantity', number: true },
    { key: 'minimumStock', label: 'Minimum Stock', number: true },
    { key: 'location', label: 'Storage Location', number: false },
  ];

  return (
    <main className="min-h-screen bg-[#030b18] p-4 text-slate-100 sm:p-7">
      <div className="mx-auto max-w-[1600px] space-y-7">

        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => navigate('/dashboard')}
              className="mb-4 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </button>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-sky-400/20 bg-sky-400/10 p-3">
                <Package className="h-7 w-7 text-sky-300" />
              </div>

              <div>
                <h1 className="text-3xl font-bold text-white">
                  Inventory Management
                </h1>
                <p className="mt-1 text-sm text-slate-400">
                  Monitor stock levels, supplies and inventory availability
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => void loadInventory()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#0a1d35] px-4 py-3 text-sm text-slate-300 hover:bg-white/10 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              onClick={openAddForm}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-400"
            >
              <Plus className="h-4 w-4" />
              Add Inventory Item
            </button>
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-300">
            <span>{error}</span>
            <button
              onClick={() => void loadInventory()}
              className="shrink-0 rounded-lg bg-rose-400/10 px-3 py-2 hover:bg-rose-400/20"
            >
              Retry
            </button>
          </div>
        )}

        {/* SUCCESS */}
        {success && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-300">
            <span>{success}</span>
            <button onClick={() => setSuccess('')}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* STATS */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map(card => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-slate-400">{card.title}</p>
                  <Icon className={`h-5 w-5 ${card.color}`} />
                </div>

                <p className="mt-4 text-3xl font-bold text-white">
                  {card.value}
                </p>
              </div>
            );
          })}
        </section>

        {/* TABLE */}
        <section className="rounded-2xl border border-white/10 bg-[#0a1d35] p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">
              Inventory Records
            </h2>

            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#061426] px-3">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search inventory..."
                  className="w-40 bg-transparent py-2 text-sm text-white outline-none placeholder:text-slate-500"
                />
              </div>

              <select
                value={filter}
                onChange={e => setFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#061426] px-3 py-2 text-sm text-white outline-none"
              >
                <option>All</option>
                <option>Available</option>
                <option>Low Stock</option>
                <option>Out of Stock</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="p-3">Item Code</th>
                  <th className="p-3">Item Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Quantity</th>
                  <th className="p-3">Minimum Stock</th>
                  <th className="p-3">Location</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-center">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      Loading inventory records...
                    </td>
                  </tr>
                ) : filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      {items.length === 0
                        ? 'No inventory records found in database.'
                        : 'No matching inventory records found.'}
                    </td>
                  </tr>
                ) : (
                  filteredItems.map(item => (
                    <tr
                      key={item.id || item.itemCode}
                      className="border-b border-white/5 hover:bg-white/[0.03]"
                    >
                      <td className="p-3 text-xs text-sky-300">
                        {item.itemCode}
                      </td>
                      <td className="p-3 font-medium text-white">
                        {item.name}
                      </td>
                      <td className="p-3 text-slate-300">
                        {item.category}
                      </td>
                      <td className="p-3 text-slate-300">
                        {item.quantity}
                      </td>
                      <td className="p-3 text-slate-300">
                        {item.minimumStock}
                      </td>
                      <td className="p-3 text-slate-300">
                        {item.location || 'Not specified'}
                      </td>
                      <td className="p-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            item.status === 'Available'
                              ? 'bg-emerald-400/10 text-emerald-300'
                              : item.status === 'Low Stock'
                              ? 'bg-amber-400/10 text-amber-300'
                              : 'bg-rose-400/10 text-rose-300'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openEditForm(item)}
                            disabled={!item.id || Boolean(deletingId)}
                            title="Edit inventory item"
                            className="rounded-lg border border-sky-400/20 bg-sky-400/10 p-2 text-sky-300 hover:bg-sky-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => void handleDeleteItem(item)}
                            disabled={!item.id || Boolean(deletingId)}
                            title="Delete inventory item"
                            className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-2 text-rose-300 hover:bg-rose-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {deletingId === item.id ? (
                              <RefreshCw className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ADD / EDIT MODAL */}
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <form
              onSubmit={handleSaveItem}
              className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-white/10 bg-[#0a1d35] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {editingItem ? 'Edit Inventory Item' : 'Add Inventory Item'}
                  </h2>
                  {editingItem && (
                    <p className="mt-1 text-xs text-slate-400">
                      {editingItem.itemCode} · Changes require independent approval
                    </p>
                  )}
                </div>

                <button type="button" onClick={closeForm} disabled={saving}>
                  <X className="h-5 w-5 text-slate-400" />
                </button>
              </div>

              {fields.map(field => (
                <label key={field.key} className="block">
                  <span className="mb-1 block text-sm text-slate-300">
                    {field.label}
                  </span>

                  <input
                    required={field.key !== 'location'}
                    min={field.number ? 0 : undefined}
                    step={field.number ? 1 : undefined}
                    type={field.number ? 'number' : 'text'}
                    value={form[field.key]}
                    onChange={e =>
                      setForm(previous => ({
                        ...previous,
                        [field.key]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                  />
                </label>
              ))}

              {editingItem && (
                <label className="block">
                  <span className="mb-1 block text-sm text-slate-300">
                    Justification for Update
                  </span>
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={3}
                    value={justification}
                    onChange={e => setJustification(e.target.value)}
                    placeholder="Explain why this inventory record needs to be updated..."
                    className="w-full rounded-xl border border-white/10 bg-[#061426] px-4 py-3 text-sm text-white outline-none focus:border-sky-400"
                  />
                  <span className="mt-1 block text-xs text-slate-500">
                    Minimum 10 characters. This request will go for independent approval.
                  </span>
                </label>
              )}

              {error && (
                <p className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-300">
                  {error}
                </p>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="w-1/2 rounded-xl border border-white/10 py-3 font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-1/2 rounded-xl bg-sky-500 py-3 font-semibold text-white hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? 'Processing...'
                    : editingItem
                    ? 'Submit Update'
                    : 'Save Inventory Item'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
