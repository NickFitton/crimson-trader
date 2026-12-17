import { planBestRun } from "./planner";

self.onmessage = ({ data }: MessageEvent<Parameters<typeof planBestRun>>) => {
  self.postMessage(planBestRun(...data));
};
