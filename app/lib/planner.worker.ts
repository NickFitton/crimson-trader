import { planRuns } from "./planner";

self.onmessage = ({ data }: MessageEvent<Parameters<typeof planRuns>>) => {
  self.postMessage(planRuns(...data));
};
