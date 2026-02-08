const crashAfter = parseInt(process.env.CRASH_AFTER_SECONDS || "10", 10);

console.log(`Starting up... will crash in ${crashAfter}s`);
console.log(`PID: ${process.pid}`);

let requestCount = 0;
const interval = setInterval(() => {
  requestCount++;
  console.log(`[crashing-app] Processed request #${requestCount}`);
}, 2000);

setTimeout(() => {
  console.error(`Unhandled exception in request handler`);
  console.error(`annot read property 'id' of undefined`);
  console.error(`processRequest (/app/index.js:42:15)`);
  clearInterval(interval);
  process.exit(1);
}, crashAfter * 1000);
