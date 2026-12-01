import { cookies } from "next/headers";
import { backendUrl, problem, sameOrigin } from "@/lib/server/backend";
import { readSession, SESSION_COOKIE } from "@/lib/server/session";

const uuid = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
function allowed(method: string, path: string) {
  if (path === "admin/interview-stages") return method === "GET" || method === "POST";
  if (new RegExp(`^admin/interview-stages/${uuid}$`).test(path)) return method === "PUT" || method === "DELETE";
  if (method === "GET") {
    return /^(dashboard|lookups|pipeline|applications|interviews|accounts|accounts\/skills|roles|departments|degree-types)$/.test(path)
      || /^admin\/(accounts|dashboard|pipeline|interviews|lookups|candidates|jobs|departments|skills|campaigns)$/.test(path)
      || /^admin\/jobs\/lookups$/.test(path)
      || new RegExp(`^admin/applications/${uuid}/workflow$`).test(path)
      || new RegExp(`^admin/applications/${uuid}/salary$`).test(path)
      || new RegExp(`^admin/interviews/${uuid}/${uuid}$`).test(path)
      || new RegExp(`^admin/accounts/${uuid}$`).test(path)
      || new RegExp(`^admin/candidates/${uuid}(?:/cv)?$`).test(path)
      || new RegExp(`^admin/applications/${uuid}$`).test(path)
      || new RegExp(`^interviews/${uuid}/${uuid}/${uuid}$`).test(path)
      || new RegExp(`^admin/(accounts|jobs)/${uuid}$`).test(path);
  }

  if (method === "POST") {
    return new RegExp(`^admin/applications/${uuid}/(stages|interviews)$`).test(path)
      || /^admin\/accounts\/(create|reset_password|set-inactive|set-active)$/.test(path)
      || /^admin\/applications\/(accept|reject)$/.test(path)
      || /^admin\/jobs\/(create|close)$/.test(path)
      || /^admin\/(departments|skills|campaigns)$/.test(path);
  }

  if (method === "PUT") {
    return new RegExp(`accounts/(update|update-candidate|change-password)`).test(path)
    || new RegExp(`^admin/interviews/${uuid}/${uuid}/(schedule|feedback)$`).test(path)
    || new RegExp(`^applications/${uuid}/${uuid}/status$`).test(path)
    || new RegExp(`^admin/applications/${uuid}/status$`).test(path)
    || new RegExp(`^admin/applications/${uuid}/salary$`).test(path)
    || new RegExp(`^(admin/)?interviews/${uuid}/${uuid}/${uuid}/(schedule|feedback)$`).test(path)
    || new RegExp(`^(admin/)?applications/${uuid}/${uuid}/status$`).test(path)
    || new RegExp(`^admin/(jobs|departments|skills|campaigns)/${uuid}$`).test(path);
  
  }

  return method === "DELETE" && new RegExp(`^admin/(jobs|departments|skills|campaigns)/${uuid}$`).test(path);
}

async function proxy(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  if (request.method !== "GET" && !sameOrigin(request)) return problem(403, "Nguồn yêu cầu không hợp lệ.");
  const session = readSession((await cookies()).get(SESSION_COOKIE)?.value, process.env.SESSION_SECRET || "");
  if (!session) return problem(401, "Phiên đăng nhập đã hết hạn.");
  const path = (await params).path.join("/");
  if (!allowed(request.method, path)) return problem(404, "API không tồn tại.");
  const multipart = request.headers.get("content-type")?.startsWith("multipart/form-data") || false;
  const body = request.method === "GET" || request.method === "DELETE" ? undefined : multipart ? await request.arrayBuffer() : await request.text();
  const bodySize = typeof body === "string" ? Buffer.byteLength(body) : body instanceof ArrayBuffer ? body.byteLength : 0;
  if (bodySize > 16 * 1024 * 1024) return problem(413, "Yêu cầu quá lớn.");
  try {
    const url = backendUrl(path);
    url.search = new URL(request.url).search;

    const upstream = await fetch(url, {
      method: request.method,
      headers: {
        Authorization: session.authorization,
        "Content-Type": multipart ? request.headers.get("content-type")! : "application/json",
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });

    const responseBody = upstream.body;

    return new Response(responseBody || null, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        ...(upstream.headers.get("content-disposition") ? { "Content-Disposition": upstream.headers.get("content-disposition")! } : {}),
      },
    });
  } catch (error) {
    return problem(
      502,
      error instanceof Error ? error.message : "Không kết nối được backend."
    );
  }
}
export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
