import { proxyBody, proxyToApi } from "@/lib/api-proxy"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return proxyToApi(`/notifications/${id}/feedback`, {
    method: "PATCH",
    body: await proxyBody(request),
  })
}
