import { guideResponse, machineDirectory } from "@/lib/discovery";

export const dynamic = "force-static";

export function GET() {
  return guideResponse("/machines.txt", machineDirectory());
}
