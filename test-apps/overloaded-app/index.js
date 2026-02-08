const http = require("http");

const leakRateMB = parseInt(process.env.LEAK_RATE_MB || "5", 10);
const leakedBuffers = [];

console.log(`[overloaded-app] Starting on port 3000`);
console.log(`[overloaded-app] Memory leak rate: ${leakRateMB}MB every 2s`);

const leakInterval = setInterval(() => {
  const buf = Buffer.alloc(leakRateMB * 1024 * 1024);
  leakedBuffers.push(buf);
  const usedMB = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
  const rssMB = Math.round(process.memoryUsage().rss / 1024 / 1024);
  console.log(
    `[overloaded-app] Memory: heap=${usedMB}MB rss=${rssMB}MB buffers=${leakedBuffers.length}`
  );

  if (rssMB > 50) {
    console.warn(
      `[overloaded-app] WARNING: Memory usage critical (${rssMB}MB)`
    );
  }
}, 2000);

const server = http.createServer((req, res) => {
  const delay = leakedBuffers.length * 100;
  console.log(`Request received, responding in ${delay}ms`);
  setTimeout(() => {
    res.writeHead(200);
    res.end(`OK (response time: ${delay}ms)\n`);
  }, delay);
});

server.listen(3000, () => {
  console.log(`Server listening on port 3000`);
});

process.on("SIGTERM", () => {
  console.log("Received SIGTERM, shutting down");
  clearInterval(leakInterval);
  server.close();
});
