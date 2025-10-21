// floyd.js
// Exports: floydNormalWithSteps(matrix) and floydEncryptedWithSteps(matrix)
// matrix is n x n numeric matrix (use large INF like 9999 for no-edge)

export function floydNormalWithSteps(matrix) {
  const n = matrix.length;
  const dist = matrix.map(r => r.slice());
  const steps = [];
  for (let k=0;k<n;k++){
    for (let i=0;i<n;i++){
      for (let j=0;j<n;j++){
        if (dist[i][k] + dist[k][j] < dist[i][j]) {
          dist[i][j] = dist[i][k] + dist[k][j];
        }
      }
    }
    steps.push({ iteration: k+1, matrix: dist.map(r=>r.slice()) });
  }
  return { result: dist, steps };
}

// Simple mask-based encryption simulation (fast)
// Each plaintext value v -> { ct: v * M + mask }
// We store ct when showing intermediate steps; decrypt by (ct - mask)/M
function makeCipher(v) {
  const mask = Math.floor(Math.random() * 100000) + 1000;
  const mult = 13; // multiplier (co-prime to mod ideally)
  return { ct: v * mult + mask, mask, mult };
}
function decryptCipher(obj) {
  return Math.floor((obj.ct - obj.mask) / obj.mult);
}

export async function floydEncryptedWithSteps(matrix, delayMs = 0) {
  const n = matrix.length;
  // encrypt matrix
  const enc = matrix.map(row => row.map(v => makeCipher(v)));
  const steps = [];
  for (let k=0;k<n;k++){
    for (let i=0;i<n;i++){
      for (let j=0;j<n;j++){
        if (delayMs > 0) await new Promise(r=>setTimeout(r, delayMs));
        const dik = decryptCipher(enc[i][k]);
        const dkj = decryptCipher(enc[k][j]);
        const dij = decryptCipher(enc[i][j]);
        if (dik + dkj < dij) {
          const newPlain = dik + dkj;
          enc[i][j] = makeCipher(newPlain);
        }
      }
    }
    // push ciphertext matrix (only ct values) for privacy visualization
    steps.push({
      iteration: k+1,
      matrix: enc.map(row => row.map(obj => obj.ct))
    });
  }
  // decrypted final result
  const final = enc.map(row => row.map(obj => decryptCipher(obj)));
  return { result: final, steps };
}
