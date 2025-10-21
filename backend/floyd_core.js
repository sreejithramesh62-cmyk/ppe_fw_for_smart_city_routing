// floyd_core.js
// Provides normal Floyd-Warshall and a simulated encrypted variant
export function floydNormal(matrix) {
  const n = matrix.length;
  const dist = matrix.map(r => r.slice());
  const steps = [];
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (dist[i][k] + dist[k][j] < dist[i][j]) {
          dist[i][j] = dist[i][k] + dist[k][j];
        }
      }
    }
    steps.push(dist.map(r => r.slice()));
  }
  return { result: dist, steps };
}

// Simple mask-based encryption simulator
function makeCipher(v) {
  const mask = Math.floor(Math.random() * 10000) + 500;
  const ct = v * 11 + mask;
  return { ct, mask };
}
function decryptCipher(obj) {
  return Math.floor((obj.ct - obj.mask) / 11);
}

export async function floydEncryptedSim(matrix, delayMs = 0) {
  const n = matrix.length;
  // create encrypted matrix
  const enc = matrix.map(row => row.map(v => makeCipher(v)));
  const steps = [];

  for (let k = 0; k < n; k++) {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
        const dik = decryptCipher(enc[i][k]);
        const dkj = decryptCipher(enc[k][j]);
        const dij = decryptCipher(enc[i][j]);
        if (dik + dkj < dij) {
          const newPlain = dik + dkj;
          enc[i][j] = makeCipher(newPlain);
        }
      }
    }
    // push ciphertext values (so intermediate steps look encrypted)
    steps.push(enc.map(row => row.map(c => c.ct)));
  }

  const resultPlain = enc.map(row => row.map(c => decryptCipher(c)));
  return { result: resultPlain, steps };
}
