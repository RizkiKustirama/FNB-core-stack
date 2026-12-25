'use client';

import React, { useState, useEffect } from 'react';
import { useCartStore } from '@/store/useCartStore';
import { formatCurrency } from '@/lib/utils';
import { Search, Plus, Minus, Check, Utensils, Coffee, AlertTriangle, Flame, X } from 'lucide-react';

interface ProductLevel {
  id: string;
  level: number;
  name: string;
  price: number;
}

interface Product {
  id: string;
  name: string;
  price: number;
  imageUrl?: string | null;
  hasLevels?: boolean;
  levels?: ProductLevel[];
  categoryId: string;
  category: { id: string; name: string };
  recipes?: {
    rawMaterial: {
      name: string;
      currentStock: number;
      minStock: number;
      unit: string;
    };
    quantityNeeded: number;
  }[];
}

interface Category {
  id: string;
  name: string;
}

export function ProductCatalog() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Level Modal State
  const [levelSelectProduct, setLevelSelectProduct] = useState<Product | null>(null);
  const [modalLevelQtys, setModalLevelQtys] = useState<Record<string, number>>({});

  const { items, addItem, updateQty, setItemQty } = useCartStore();

  const handleOpenLevelModal = (prod: Product) => {
    const initialQtys: Record<string, number> = {};
    prod.levels?.forEach((lvl) => {
      const cartItem = items.find((ci) => ci.cartItemId === `${prod.id}_${lvl.id}`);
      initialQtys[lvl.id] = cartItem ? cartItem.qty : 0;
    });
    setModalLevelQtys(initialQtys);
    setLevelSelectProduct(prod);
  };

  const handleSaveLevelModal = () => {
    if (!levelSelectProduct || !levelSelectProduct.levels) return;

    levelSelectProduct.levels.forEach((lvl) => {
      const qty = modalLevelQtys[lvl.id] || 0;
      setItemQty(
        {
          id: levelSelectProduct.id,
          name: levelSelectProduct.name,
          price: lvl.price,
          imageUrl: null,
          productLevelId: lvl.id,
          levelName: lvl.name,
        },
        qty
      );
    });

    setLevelSelectProduct(null);
  };

  const handleProductCardClick = (prod: Product) => {
    if (prod.hasLevels && prod.levels && prod.levels.length > 0) {
      handleOpenLevelModal(prod);
    } else {
      addItem({
        id: prod.id,
        name: prod.name,
        price: prod.price,
        imageUrl: null,
      });
    }
  };

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const [prodRes, catRes] = await Promise.all([
          fetch('/api/v1/products?activeOnly=true'),
          fetch('/api/v1/categories'),
        ]);

        const prodData = await prodRes.json();
        const catData = await catRes.json();

        if (prodData.success) setProducts(prodData.data);
        if (catData.success) setCategories(catData.data);
      } catch (err) {
        console.error('Failed to fetch catalog:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const filteredProducts = products.filter((prod) => {
    const matchesCat = selectedCategory === 'ALL' || prod.categoryId === selectedCategory;
    const matchesSearch = prod.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const modalTotalQty = Object.values(modalLevelQtys).reduce((sum, q) => sum + q, 0);
  const modalTotalAmount =
    levelSelectProduct?.levels?.reduce((sum, lvl) => {
      const qty = modalLevelQtys[lvl.id] || 0;
      return sum + qty * lvl.price;
    }, 0) || 0;

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 overflow-hidden">
      {/* Top Section Header & Filter Controls */}
      <div className="p-4 lg:p-6 pb-2 shrink-0 space-y-4 bg-slate-100">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 leading-tight">Menu</h1>
            <p className="text-xs text-slate-500 font-medium">
              Pilih item menu untuk ditambahkan ke pesanan
            </p>
          </div>

          {/* Search Bar Input */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari item menu..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-full text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
          </div>
        </div>

        {/* Category Pills Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
              selectedCategory === 'ALL'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
          >
            Semua Menu
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grid Menu Catalog — Clean Typography-First Touch Cards */}
      <div className="flex-1 p-4 lg:p-6 overflow-y-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center text-slate-400 text-xs font-medium">
            Memuat katalog menu...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs py-12">
            <Utensils className="w-12 h-12 text-slate-300 mb-2 stroke-1" />
            <p className="font-bold text-slate-700">Tidak ada menu yang sesuai dengan pencarian.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
            {filteredProducts.map((prod) => {
              const lowStockRecipe = prod.recipes?.find(
                (r) => r.rawMaterial.currentStock <= r.rawMaterial.minStock
              );

              const hasLevels = Boolean(prod.hasLevels && prod.levels && prod.levels.length > 0);
              const minPrice = hasLevels
                ? Math.min(...prod.levels!.map((l) => l.price))
                : prod.price;

              const cartItemsForProduct = items.filter((ci) => ci.productId === prod.id);
              const totalQtyInCart = cartItemsForProduct.reduce((sum, ci) => sum + ci.qty, 0);
              const isDrink = prod.category.name.toLowerCase().includes('minum');

              return (
                <div
                  key={prod.id}
                  onClick={() => handleProductCardClick(prod)}
                  className={`bg-white rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md border transition-all cursor-pointer flex flex-col justify-between min-h-[144px] group relative active:scale-[0.99] ${
                    totalQtyInCart > 0
                      ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20'
                      : 'border-slate-200/90 hover:border-blue-300'
                  }`}
                >
                  {/* Top Row: Category Badge + Status/Cart Indicator */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg uppercase tracking-wider ${
                          isDrink
                            ? 'text-cyan-700 bg-cyan-50 border border-cyan-100'
                            : 'text-blue-700 bg-blue-50 border border-blue-100'
                        }`}
                      >
                        {isDrink ? (
                          <Coffee className="w-2.5 h-2.5 shrink-0" />
                        ) : (
                          <Utensils className="w-2.5 h-2.5 shrink-0" />
                        )}
                        <span className="truncate max-w-[90px]">{prod.category.name}</span>
                      </span>

                      {hasLevels && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/70 px-1.5 py-0.5 rounded-lg">
                          <Flame className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                          <span>{prod.levels?.length} Lvl</span>
                        </span>
                      )}
                    </div>

                    {totalQtyInCart > 0 && (
                      <div className="bg-emerald-600 text-white px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-1 font-black text-[11px] shrink-0">
                        <Check className="w-3 h-3 stroke-[3]" />
                        <span>{totalQtyInCart}</span>
                      </div>
                    )}
                  </div>

                  {/* Middle: Bold Menu Title & Low Stock Indicator */}
                  <div className="my-2.5">
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-[15px] leading-snug line-clamp-2 group-hover:text-blue-700 transition">
                      {prod.name}
                    </h3>

                    {lowStockRecipe && (
                      <div
                        className="mt-1.5 inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded-md text-[9px] font-bold"
                        title={`Stok bahan (${lowStockRecipe.rawMaterial.name}) menipis`}
                      >
                        <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
                        <span>STOK NIPIS</span>
                      </div>
                    )}
                  </div>

                  {/* Bottom Row: Prominent Price & Quick Action Stepper */}
                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {hasLevels ? (
                        <div>
                          <span className="text-[9px] font-semibold text-slate-400 uppercase block leading-none">
                            Mulai dari
                          </span>
                          <span className="text-xs sm:text-sm text-blue-700 font-black truncate block mt-0.5">
                            {formatCurrency(minPrice)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs sm:text-sm text-blue-700 font-black truncate block">
                          {formatCurrency(prod.price)}
                        </span>
                      )}
                    </div>

                    {/* Action Controls */}
                    {hasLevels ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenLevelModal(prod);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 transition shadow-xs shrink-0 ${
                          totalQtyInCart > 0
                            ? 'bg-amber-500 hover:bg-amber-600 text-white'
                            : 'bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-700 border border-amber-200'
                        }`}
                      >
                        <Flame className="w-3 h-3" />
                        <span>{totalQtyInCart > 0 ? `Atur (${totalQtyInCart})` : 'Pilih'}</span>
                      </button>
                    ) : totalQtyInCart > 0 ? (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 bg-slate-100 rounded-xl p-0.5 border border-slate-200 shadow-xs shrink-0"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            updateQty(
                              cartItemsForProduct[0].cartItemId,
                              cartItemsForProduct[0].qty - 1
                            )
                          }
                          className="w-7 h-7 rounded-lg bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition shadow-xs active:scale-95"
                          title="Kurangi"
                        >
                          <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                        <span className="text-xs font-black text-slate-900 px-1 min-w-[20px] text-center">
                          {totalQtyInCart}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            addItem({
                              id: prod.id,
                              name: prod.name,
                              price: prod.price,
                              imageUrl: null,
                            })
                          }
                          className="w-7 h-7 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center transition shadow-xs active:scale-95"
                          title="Tambah"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleProductCardClick(prod);
                        }}
                        className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white flex items-center justify-center transition shadow-xs shrink-0"
                        title="Tambah ke Pesanan"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Multi-Stepper Level Selection Modal */}
      {levelSelectProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95">
            {/* Sticky Header */}
            <div className="flex items-center justify-between border-b border-slate-100 p-4 shrink-0 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 shrink-0 flex items-center justify-center text-amber-600 font-black text-sm">
                  {levelSelectProduct.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <Flame className="w-3 h-3 text-amber-500 fill-amber-500" />
                      Pilihan Level
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight mt-0.5 line-clamp-1">
                    {levelSelectProduct.name}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setLevelSelectProduct(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Level Rows List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <p className="text-[11px] text-slate-500 font-medium mb-1">
                Atur jumlah porsi untuk setiap level kepedasan:
              </p>

              {levelSelectProduct.levels?.map((lvl) => {
                const qty = modalLevelQtys[lvl.id] || 0;
                return (
                  <div
                    key={lvl.id}
                    className={`p-3 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                      qty > 0
                        ? 'bg-amber-50/80 border-amber-300 shadow-xs'
                        : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          qty > 0
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        {lvl.level}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 leading-tight truncate">
                          {lvl.name}
                        </div>
                        <div className="text-xs font-black text-blue-700 mt-0.5">
                          {formatCurrency(lvl.price)}
                        </div>
                      </div>
                    </div>

                    {/* Stepper for this Level */}
                    <div className="flex items-center gap-1.5 bg-white rounded-xl p-1 border border-slate-200 shadow-xs shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setModalLevelQtys((prev) => ({
                            ...prev,
                            [lvl.id]: Math.max(0, (prev[lvl.id] || 0) - 1),
                          }))
                        }
                        disabled={qty === 0}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent transition active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                      <span className="text-xs font-black text-slate-900 min-w-[20px] text-center">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setModalLevelQtys((prev) => ({
                            ...prev,
                            [lvl.id]: (prev[lvl.id] || 0) + 1,
                          }))
                        }
                        className="w-7 h-7 rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center transition active:scale-95 shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sticky Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Total Dipilih
                </span>
                <span className="text-sm font-black text-slate-900">
                  {modalTotalQty} Porsi{' '}
                  <span className="text-blue-600 font-bold">
                    ({formatCurrency(modalTotalAmount)})
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLevelSelectProduct(null)}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveLevelModal}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition active:scale-95"
                >
                  Simpan ke Pesanan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
