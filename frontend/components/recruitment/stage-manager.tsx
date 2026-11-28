"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, useApi } from "@/hooks/use-api";
import { useRecruitment } from "@/components/recruitment/provider";
import { LoadState, Modal } from "@/components/recruitment/shared";

type Stage = {
  id: string;
  name: string;
  order: number;
  inUse: boolean;
  historyOnly?: boolean;
};
const endpoint = "admin/interview-stages";

export function StageManager({ onClose }: { onClose: () => void }) {
  const stages = useApi<Stage[]>(endpoint);
  const { refresh, notify } = useRecruitment();
  const [editing, setEditing] = useState<Stage | null>(null);
  const [deleting, setDeleting] = useState<Stage | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const nextOrder = Math.min(2147483647, (stages.data?.at(-1)?.order ?? 0) + 1);

  function edit(stage: Stage | null) {
    setEditing(stage);
    setDeleting(null);
    setError("");
    setFormVersion((value) => value + 1);
    requestAnimationFrame(() => nameInput.current?.focus());
  }

  async function mutate(path: string, options: RequestInit, message: string) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await api(path, options);
      edit(null);
      refresh();
      notify(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được thay đổi.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") ?? "").trim();
    const order = editing?.inUse ? editing.order : Number(fields.get("order"));
    if (!name) {
      setError("Nhập tên vòng phỏng vấn.");
      return;
    }
    void mutate(
      editing ? endpoint + "/" + editing.id : endpoint,
      {
        method: editing ? "PUT" : "POST",
        body: JSON.stringify({ name, order }),
      },
      editing ? "Đã cập nhật vòng phỏng vấn." : "Đã thêm vòng phỏng vấn.",
    );
  }

  return (
    <Modal title="Quản lý vòng phỏng vấn" onClose={onClose}>
      <div className="schedule-form stage-manager" aria-busy={busy}>
        <LoadState
          loading={stages.loading}
          error={stages.error}
          reload={stages.reload}
        />
        {stages.data && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Thứ tự</th>
                    <th>Tên vòng tuyển dụng</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {stages.data.map((stage) => (
                    <tr key={stage.id}>
                      <td>{stage.order}</td>
                      <td>
                        <strong>{stage.name}</strong>
                        {stage.historyOnly ? (
                          <small>Chỉ lưu lịch sử</small>
                        ) : (
                          stage.inUse && <small>Đã có hồ sơ</small>
                        )}
                      </td>
                      <td>
                        {!stage.historyOnly && (
                          <button
                            className="text-link"
                            type="button"
                            disabled={busy}
                            onClick={() => edit(stage)}
                            aria-label={"Sửa " + stage.name}
                          >
                            Sửa
                          </button>
                        )}
                        {!stage.inUse && !stage.historyOnly && (
                          <>
                            {" · "}
                            <button
                              className="text-link"
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                setDeleting(stage);
                                setError("");
                              }}
                              aria-label={"Xóa " + stage.name}
                            >
                              Xóa
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!stages.data.length && (
                    <tr>
                      <td colSpan={3}>Chưa có vòng phỏng vấn.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {deleting ? (
              <div className="modal-actions">
                <span>Xóa vòng “{deleting.name}”?</span>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => {
                    setDeleting(null);
                    setError("");
                  }}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() =>
                    void mutate(
                      endpoint + "/" + deleting.id,
                      { method: "DELETE" },
                      "Đã xóa vòng phỏng vấn.",
                    )
                  }
                >
                  Xác nhận xóa
                </button>
              </div>
            ) : (
              <form
                key={formVersion}
                className="stage-editor"
                onSubmit={submit}
              >
                <h3>
                  {editing ? "Sửa vòng phỏng vấn" : "Thêm vòng phỏng vấn"}
                </h3>
                <label>
                  Tên vòng tuyển dụng
                  <input
                    ref={nameInput}
                    name="name"
                    defaultValue={editing?.name}
                    required
                    maxLength={255}
                    disabled={busy}
                  />
                </label>
                <label>
                  Thứ tự
                  <input
                    name="order"
                    type="number"
                    min={1}
                    max={2147483647}
                    defaultValue={editing?.order ?? nextOrder}
                    required
                    readOnly={editing?.inUse}
                    disabled={busy}
                  />
                </label>
                {editing?.inUse && (
                  <p className="muted">Vòng đã có hồ sơ, chỉ được đổi tên.</p>
                )}
                <div className="modal-actions">
                  {editing && (
                    <button
                      type="button"
                      className="button secondary"
                      disabled={busy}
                      onClick={() => edit(null)}
                    >
                      Hủy sửa
                    </button>
                  )}
                  <button className="button primary" disabled={busy}>
                    {busy
                      ? "Đang lưu…"
                      : editing
                        ? "Lưu thay đổi"
                        : "Thêm vòng tuyển dụng"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
