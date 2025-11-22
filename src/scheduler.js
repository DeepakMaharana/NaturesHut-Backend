const cron = require("node-cron");

// load jobs
const syncRatesJob = require("./jobs/syncRates");
const cleanOldFilesJob = require("./jobs/cleanOldFiles");

console.log("Scheduler started.");

// Run syncRates every 5 minutes
cron.schedule("*/5 * * * *", async () => {
  console.log("Running: syncRates");
  try {
    await syncRatesJob();
  } catch (e) {
    console.error("Error in syncRates:", e);
  }
});
