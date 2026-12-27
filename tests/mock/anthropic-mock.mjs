// Tiny stand-in for POST /v1/messages that returns the sample pack, for local Worker tests.
import http from "node:http";
import { SAMPLE_PACK } from "../../app/lib/sample-pack.js";
const mode = process.argv[2] || "ok"; // ok | refusal
let calls = 0;
http.createServer(async (req, res) => {
  for await (const _ of req);
  calls++;
  const { source, ...pack } = SAMPLE_PACK;
  const body = {
    id: "msg_mock", type: "message", role: "assistant", model: "claude-opus-5-6",
    stop_reason: mode === "refusal" ? "refusal" : "end_turn", stop_sequence: null,
    content: mode === "refusal" ? [] : [{ type: "text", text: JSON.stringify(pack) }],
    usage: { input_tokens: 2100, output_tokens: 7400 },
  };
  res.writeHead(200, { "content-type": "application/json", "request-id": "req_mock" });
  res.end(JSON.stringify(body));
  console.log("mock call", calls, req.url);
}).listen(Number(process.env.MOCK_PORT || 9911));
