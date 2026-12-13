import { follow } from "@/lib/inheritance";

self.onmessage = ({ data }: MessageEvent<{ seed: number; map: string }>) => {
  self.postMessage(follow(data.seed, data.map));
};
