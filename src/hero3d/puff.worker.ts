import { inflate } from "./shapes";

self.onmessage = ({ data }: MessageEvent<{ light: boolean }>) => {
  const forms = inflate(data.light);
  const transfer = Object.values(forms).flatMap((set) => set.flatMap((f) => [f.position.buffer, f.normal.buffer, f.index.buffer]));
  self.postMessage(forms, { transfer: transfer as ArrayBuffer[] });
};
