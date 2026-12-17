// ULIDs: 48 bits of time and 80 random bits in Crockford base32. They sort by creation time, so the
// event log needs no separate sequence number. Ids made in the same millisecond keep their order.

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function encodeTime(ms: number): string {
  let out = '';
  for (let i = 0; i < 10; i++) {
    out = ALPHABET[ms % 32] + out;
    ms = Math.floor(ms / 32);
  }
  return out;
}

function randomDigits(): number[] {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b % 32);
}

/** Makes a ULID generator. Each call with the same or an earlier time increments the last id. */
export function ulidFactory(random: () => number[] = randomDigits) {
  let lastTime = -1;
  let last: number[] = [];
  return (now: number = Date.now()): string => {
    if (now <= lastTime) {
      let i = last.length - 1;
      while (i >= 0 && last[i] === 31) last[i--] = 0;
      if (i < 0) throw new Error('ULID random part overflowed');
      last[i]! += 1;
    } else {
      lastTime = now;
      last = random().slice(0, 16);
    }
    return encodeTime(lastTime) + last.map((d) => ALPHABET[d]).join('');
  };
}

export const ulid = ulidFactory();
