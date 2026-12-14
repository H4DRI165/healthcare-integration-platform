import { requestText } from "./client";

export interface Ack {
  code: string; // MSA-1: AA, AE or AR
  text: string; // MSA-3
  raw: string; // one segment per line
}

export async function sendHl7(message: string): Promise<Ack> {
  const reply = await requestText("/api/hl7/messages", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: message,
  });
  const raw = reply.replace(/\r\n?/g, "\n").trim();
  const msa = raw.split("\n").find((line) => line.startsWith("MSA|"));
  const fields = msa?.split("|") ?? [];
  return { code: fields[1] ?? "", text: fields[3] ?? "", raw };
}
