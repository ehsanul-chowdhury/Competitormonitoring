import { NextResponse } from "next/server"

import { apiFetch, ApiError } from "@/lib/backend-client"
import { getCurrentWorkspace } from "@/lib/workspace"

export async function GET() {
  const workspace = await getCurrentWorkspace()
  if (!workspace) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const data = await apiFetch(
      { id: workspace.userId, email: workspace.userEmail },
      `/ai/suggestions?workspaceId=${workspace.id}`
    )
    return NextResponse.json(data)
  } catch (error) {
    // Starter questions are a convenience, so a failure here degrades to an
    // empty list rather than blocking the assistant from opening.
    if (error instanceof ApiError) {
      return NextResponse.json({ suggestions: [] }, { status: 200 })
    }
    return NextResponse.json({ suggestions: [] }, { status: 200 })
  }
}
