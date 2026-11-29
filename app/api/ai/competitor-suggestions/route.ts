import { proxyBody, proxyToApi } from "@/lib/api-proxy"

export async function POST(request: Request) {
  return proxyToApi("/ai/competitor-suggestions", {
    method: "POST",
    body: await proxyBody(request),
  })
}
