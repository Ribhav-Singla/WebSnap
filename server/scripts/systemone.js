// Calls the local System One endpoint once and prints the JSON it returns.
//   node scripts/systemone.js
//   node scripts/systemone.js "the state to classify"
//   SYSTEMONE_URL=http://127.0.0.1:9000/v1/systemone node scripts/systemone.js

const url = process.env.SYSTEMONE_URL || "http://127.0.0.1:8000/v1/systemone";

const payload = {
  model: process.env.SYSTEMONE_MODEL || "jevos-v5",
  state: "I was charged twice for the same order.",
  questions: {
    billing: {
      type: "noul",
      instructions: "Is this a billing problem?"
    },
    refund: {
      type: "noul",
      instructions: "Should the customer potentially receive a refund?"
    },
    technical: {
      type: "noul",
      instructions: "Is this a technical issue?"
    }
  }
};

let response;
try {
  response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(120_000),
  });
} catch (error) {
  console.error(`Could not reach ${url}: ${error.message}`);
  process.exit(1);
}

const body = await response.text();
if (!response.ok) {
  console.error(`HTTP ${response.status} ${response.statusText}\n${body}`);
  process.exit(1);
}

try {
  console.log(JSON.stringify(JSON.parse(body), null, 4));
} catch {
  console.error(`Not JSON:\n${body}`);
  process.exit(1);
}
