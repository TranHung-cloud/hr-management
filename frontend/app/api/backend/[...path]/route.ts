import { cookies } from "next/headers";
import { backendUrl, problem, sameOrigin } from "@/lib/server/backend";
import { readSession, SESSION_COOKIE } from "@/lib/server/session";

const uuid = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
function allowed(method: string, path: string) {
  if (path === "admin/interview-stages") return method === "GET" || method === "POST";
  if (new RegExp(`^admin/interview-stages/${uuid}$`).test(path)) return method === "PUT" || method === "DELETE";
  if (method === "GET") {
    return /^(dashboard|lookups|pipeline|applications|interviews|accounts|roles|departments)$/.test(path)
      || /^admin\/(accounts|applications|dashboard|pipeline|interviews|lookups)$/.test(path)
      || new RegExp(`^admin/applications/${uuid}/(salary|workflow)$`).test(path)
      || new RegExp(`^admin/accounts/${uuid}$`).test(path)
      || new RegExp(`^admin/interviews/${uuid}/${uuid}$`).test(path);
  }

  if (method === "POST") {
    return new RegExp(`^admin/applications/${uuid}/(stages|interviews|reopen)$`).test(path)
      || /^admin\/accounts\/(create|reset_password|set-inactive|set-active)$/.test(path)
      || /^admin\/applications\/(accept|reject)$/.test(path);
  }

  return method === "PUT" && (
    new RegExp(`^admin/interviews/${uuid}/${uuid}/(schedule|feedback)$`).test(path)
    || new RegExp(`^admin/applications/${uuid}/(status|salary)$`).test(path)
  );
}

async function proxy(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (request.method !== "GET" && !sameOrigin(request)) return problem(403, "Nguồn yêu cầu không hợp lệ.");
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value, process.env.SESSION_SECRET || "");
  if (!session) return problem(401, "Phiên đăng nhập đã hết hạn.");
  const path = (await params).path.join("/");
  if (!allowed(request.method, path)) return problem(404, "API không tồn tại.");
  const body = request.method === "GET" ? undefined : await request.text();
  if (body && Buffer.byteLength(body) > 65536) return problem(413, "Yêu cầu quá lớn.");
  try {
    const url = backendUrl(path);
    url.search = new URL(request.url).search;

    const upstream = await fetch(url, {
      method: request.method,
      headers: {
        Authorization: session.authorization,
        "Content-Type": "application/json",
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

    const responseBody = await upstream.text();

    return new Response(responseBody || null, {
      status: upstream.status,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return problem(
      502,
      error instanceof Error
        ? error.message
        : "Không kết nối được backend."
    );
  }

}
export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
