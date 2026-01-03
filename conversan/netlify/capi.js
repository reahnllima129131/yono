// netlify/functions/capi.js

exports.handler = async function(event, context) {
  // Only allow POST requests
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const data = JSON.parse(event.body);
    const crypto = require('crypto');

    // Helper: Hash data for Facebook security (SHA256)
    function hash(string) {
      if (!string) return undefined;
      const normalized = string.trim().toLowerCase();
      return crypto.createHash('sha256').update(normalized).digest('hex');
    }

    // Get User IP and Agent from Netlify
    const clientIp = event.headers["client-ip"] || event.headers["x-nf-client-connection-ip"];
    const userAgent = event.headers["user-agent"];

    // Prepare Payload
    const payload = {
      data: [
        {
          event_name: data.eventName || "Lead",
          event_time: Math.floor(Date.now() / 1000),
          action_source: "website",
          event_source_url: event.headers.referer,
          user_data: {
            client_user_agent: userAgent,
            client_ip_address: clientIp,
            em: hash(data.email), // Hashed Email (if available)
            ph: hash(data.phone), // Hashed Phone (if available)
            fbc: data.fbc,
            fbp: data.fbp
          },
          custom_data: data.customData || {}
        }
      ]
    };

    // Retrieve Secrets from Netlify Settings
    const pixelId = process.env.FB_PIXEL_ID;
    const token = process.env.FB_ACCESS_TOKEN;

    if (!pixelId || !token) {
      console.error("Missing Env Vars");
      return { statusCode: 500, body: JSON.stringify({ error: "Configuration Error on Server" }) };
    }
    
    // Send to Facebook
    const response = await fetch(`https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    return {
      statusCode: 200,
      body: JSON.stringify(result)
    };

  } catch (error) {
    console.error("CAPI Error:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }
};