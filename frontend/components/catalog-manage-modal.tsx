"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Plus,
  Pencil,
  Trash2,
  Check,
  Search,
  AlertCircle,
  Building2,
  Wrench,
  Megaphone,
} from "lucide-react";

export type CatalogType = "department" | "skill" | "campaign";

export interface CatalogItem {
  id: string;
  name: string;
  secondary?: string; // Dùng cho Kênh triển khai (cpMedium) của Chiến dịch
}

interface CatalogManageModalProps {
  isOpen: boolean;
  type: CatalogType;
  items: CatalogItem[];
  onClose: () => void;
  onCreate: (payload: { name: string; secondary?: string }) => Promise<string | void>;
  onUpdate: (id: string, payload: { name: string; secondary?: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreatedId?: (id: string) => void;
  onDeletedId?: (id: string) => void;
}

const META: Record<
  CatalogType,
  {
    title: string;
    subtitle: string;
    namePlaceholder: string;
    secondaryPlaceholder?: string;
    icon: React.ReactNode;
  }
> = {
  department: {
    title: "Quản lý phòng ban",
    subtitle: "Thêm, chỉnh sửa hoặc xóa phòng ban trong hệ thống",
    namePlaceholder: "Nhập tên phòng ban (VD: Phòng Kỹ thuật, Khối Kinh doanh...)",
    icon: <Building2 size={18} />,
  },
  skill: {
    title: "Quản lý kỹ năng",
    subtitle: "Danh mục kỹ năng chuyên môn và kỹ năng mềm cho tin tuyển dụng",
    namePlaceholder: "Nhập tên kỹ năng (VD: ReactJS, Spring Boot, SQL...)",
    icon: <Wrench size={18} />,
  },
  campaign: {
    title: "Quản lý chiến dịch tuyển dụng",
    subtitle: "Quản lý nguồn và kênh đăng tin tuyển dụng",
    namePlaceholder: "Nguồn chiến dịch (VD: TopCV, LinkedIn, Facebook...)",
    secondaryPlaceholder: "Kênh triển khai (VD: Trang tuyển dụng, Mạng xã hội...)",
    icon: <Megaphone size={18} />,
  },
};

export function CatalogManageModal({
  isOpen,
  type,
  items,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  onCreatedId,
  onDeletedId,
}: CatalogManageModalProps) {
  const meta = META[type];
  const isCampaign = type === "campaign";

  // State thêm mới
  const [newName, setNewName] = useState("");
  const [newSecondary, setNewSecondary] = useState("");

  // State chỉnh sửa inline
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSecondary, setEditSecondary] = useState("");

  // State tìm kiếm & trạng thái API
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNewName("");
    setNewSecondary("");
    setEditingId(null);
    setSearch("");
    setError(null);

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc, true);
    return () => window.removeEventListener("keydown", handleEsc, true);
  }, [isOpen, type, onClose]);

  if (!isOpen) return null;

  const filteredItems = items.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      (item.secondary && item.secondary.toLowerCase().includes(q))
    );
  });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (isCampaign && !newSecondary.trim()) return;

    setError(null);
    setBusy(true);
    try {
      const createdId = await onCreate({
        name: newName.trim(),
        ...(isCampaign ? { secondary: newSecondary.trim() } : {}),
      });
      if (createdId && onCreatedId) {
        onCreatedId(createdId);
      }
      setNewName("");
      setNewSecondary("");
    } catch (err: unknown) {
      setError((err as Error)?.message || "Không thể thêm mới. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item: CatalogItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditSecondary(item.secondary || "");
    setError(null);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim()) return;
    if (isCampaign && !editSecondary.trim()) return;

    setError(null);
    setBusy(true);
    try {
      await onUpdate(id, {
        name: editName.trim(),
        ...(isCampaign ? { secondary: editSecondary.trim() } : {}),
      });
      setEditingId(null);
    } catch (err: unknown) {
      setError((err as Error)?.message || "Cập nhật thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: CatalogItem) => {
    const label = item.secondary ? `${item.name} (${item.secondary})` : item.name;
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${label}"?`)) return;

    setError(null);
    setBusy(true);
    try {
      await onDelete(item.id);
      if (editingId === item.id) setEditingId(null);
      if (onDeletedId) onDeletedId(item.id);
    } catch (err: unknown) {
      setError((err as Error)?.message || "Không thể xóa mục này vì đang được sử dụng.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-neutral-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 bg-[#fbf9f6] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#264e43]/10 text-[#264e43] flex items-center justify-center">
              {meta.icon}
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-800">{meta.title}</h3>
              <p className="text-[11px] text-neutral-500">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Thêm mới */}
        <form onSubmit={handleAdd} className="p-4 border-b border-neutral-100 bg-[#fbf9f6]/60 shrink-0">
          <div className={`grid grid-cols-1 ${isCampaign ? "sm:grid-cols-2" : ""} gap-2`}>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={meta.namePlaceholder}
              required
              className="w-full px-3 py-2 rounded-lg border border-[#dcded4] bg-white text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-[#264e43] outline-none"
            />
            {isCampaign && (
              <input
                type="text"
                value={newSecondary}
                onChange={(e) => setNewSecondary(e.target.value)}
                placeholder={meta.secondaryPlaceholder}
                required
                className="w-full px-3 py-2 rounded-lg border border-[#dcded4] bg-white text-xs text-neutral-800 placeholder:text-neutral-400 focus:border-[#264e43] outline-none"
              />
            )}
          </div>
          <div className="mt-2.5 flex justify-end">
            <button
              type="submit"
              disabled={busy || !newName.trim() || (isCampaign && !newSecondary.trim())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#264e43] hover:bg-[#1e3f36] text-white shadow-xs disabled:opacity-50 transition-colors"
            >
              <Plus size={14} />
              <span>Thêm mới</span>
            </button>
          </div>
        </form>

        {/* Thông báo lỗi */}
        {error && (
          <div className="mx-4 mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2 shrink-0">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Thanh tìm kiếm */}
        <div className="px-4 pt-3 shrink-0">
          <div className="relative">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm kiếm trong danh sách..."
              className="w-full !pl-8 pr-3 py-1.5 rounded-lg border border-[#dcded4] bg-[#fffefd] text-xs text-neutral-700 placeholder:text-neutral-400 focus:border-[#264e43] outline-none"
            />
          </div>
        </div>

        {/* Danh sách */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-neutral-400">
              Chưa có dữ liệu phù hợp.
            </div>
          ) : (
            <div className="divide-y divide-[#f0ece5] rounded-xl border border-[#e8e1d7] overflow-hidden">
              {filteredItems.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white hover:bg-[#fbf9f6] transition-colors"
                  >
                    {isEditing ? (
                      <div className={`flex-1 grid grid-cols-1 ${isCampaign ? "sm:grid-cols-2" : ""} gap-2`}>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              void handleSaveEdit(item.id);
                            }
                          }}
                          autoFocus
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#264e43] bg-white text-xs font-medium text-neutral-900 outline-none"
                        />
                        {isCampaign && (
                          <input
                            type="text"
                            value={editSecondary}
                            onChange={(e) => setEditSecondary(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleSaveEdit(item.id);
                              }
                            }}
                            placeholder="Kênh triển khai..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#dcded4] bg-white text-xs text-neutral-700 focus:border-[#264e43] outline-none"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-neutral-800">
                          {item.name}
                        </p>
                        {item.secondary && (
                          <p className="truncate text-[11px] text-neutral-500 mt-0.5">
                            Kênh: <span className="font-medium text-[#264e43]">{item.secondary}</span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Thao tác Sửa / Xóa */}
                    <div className="flex shrink-0 items-center gap-1">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(item.id)}
                            disabled={busy}
                            title="Lưu thay đổi"
                            className="p-1.5 rounded-md text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Check size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            title="Hủy"
                            className="p-1.5 rounded-md text-neutral-400 hover:bg-neutral-100 transition-colors"
                          >
                            <X size={15} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            title="Chỉnh sửa"
                            className="p-1.5 rounded-md text-neutral-500 hover:text-[#264e43] hover:bg-emerald-50 transition-colors"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(item)}
                            title="Xóa"
                            className="p-1.5 rounded-md text-neutral-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-neutral-100 bg-[#fbf9f6] shrink-0">
          <span className="text-[11px] text-neutral-500">
            Tổng cộng: <strong className="text-neutral-800">{items.length}</strong> mục
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold border border-[#dcded4] bg-white text-neutral-700 hover:bg-neutral-50 transition-colors"
          >
            Hoàn tất
          </button>
        </div>
      </div>
    </div>
  );
}