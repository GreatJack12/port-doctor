// Pure-JS ZIP reader supporting Stored (method 0) and Deflate (method 8)
// Works in modern browsers (via DecompressionStream) and Node.js (via zlib).

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

function findEocd(view) {
  const minOffset = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      return i;
    }
  }
  return -1;
}

async function inflateRaw(compressed) {
  if (typeof DecompressionStream !== "undefined") {
    const stream = new Blob([compressed])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error("This browser does not support DecompressionStream for .zip files.");
}

export async function extractTextFilesFromZip(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocdOffset = findEocd(view);
  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP file: end-of-central-directory record not found.");
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const results = [];

  let ptr = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > view.byteLength || view.getUint32(ptr, true) !== CD_SIG) {
      break;
    }

    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const lfhOffset = view.getUint32(ptr + 42, true);

    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const lower = name.toLowerCase();
    const isTextCandidate =
      !name.endsWith("/") &&
      (lower.endsWith(".log") ||
        lower.endsWith(".txt") ||
        lower.endsWith(".ini") ||
        lower.endsWith(".err") ||
        lower.endsWith(".env"));

    if (!isTextCandidate) continue;
    if (lfhOffset + 30 > view.byteLength || view.getUint32(lfhOffset, true) !== LFH_SIG) {
      continue;
    }

    const lfhNameLen = view.getUint16(lfhOffset + 26, true);
    const lfhExtraLen = view.getUint16(lfhOffset + 28, true);
    const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + compSize);

    let unpacked;
    if (method === 0) {
      unpacked = slice;
    } else if (method === 8) {
      unpacked = await inflateRaw(slice);
    } else {
      continue;
    }

    // Handle UTF-16LE logs if present
    let text;
    if (unpacked.length >= 2 && unpacked[0] === 0xff && unpacked[1] === 0xfe) {
      text = new TextDecoder("utf-16le").decode(unpacked.subarray(2));
    } else {
      text = decoder.decode(unpacked);
    }

    results.push({ name, text });
  }

  return results;
}
