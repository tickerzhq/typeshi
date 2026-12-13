import { agentGuide, guideResponse } from "@/lib/discovery";

export const dynamic = "force-static";

export function GET() {
  return guideResponse("/agents.txt", agentGuide());
}
