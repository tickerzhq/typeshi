import { nextRound } from "@/lib/question-round";

self.onmessage = ({ data }: MessageEvent<{ generation: number; weights: number[] }>) => {
  self.postMessage(nextRound(data.generation, data.weights));
};
