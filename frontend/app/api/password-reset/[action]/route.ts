import { backendUrl, problem, sameOrigin } from "@/lib/server/backend";

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  if (!sameOrigin(request)) return problem(403, "Nguồn yêu cầu không hợp lệ.");
  const { action } = await params;
  if (action !== "request" && action !== "confirm") return problem(404, "API không tồn tại.");
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 4096) return problem(413, "Yêu cầu quá lớn.");
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return problem(400, "Dữ liệu không hợp lệ."); }

  try {
    const upstream = await fetch(backendUrl(`auth/password-reset/${action}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") || "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return problem(502, "Không kết nối được dịch vụ đặt lại mật khẩu.");
  }
}
