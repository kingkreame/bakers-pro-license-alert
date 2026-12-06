// Netlify Scheduled Function. It calls the app's daily job.
// Set APP_URL (or rely on Netlify's URL) and CRON_SECRET.

exports.config = { schedule: "0 13 * * *" };

exports.handler = async function () {
  const base = (process.env.APP_URL || process.env.URL || "").replace(/\/$/, "");
  if (!base || !process.env.CRON_SECRET) {
    return { statusCode: 500, body: "APP_URL and CRON_SECRET are required" };
  }
  const response = await fetch(`${base}/api/cron/daily`, {
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  const body = await response.text();
  return { statusCode: response.status, body };
};
