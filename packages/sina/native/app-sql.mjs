import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function runAppSql({ table, sql, params, limit, columns, rows }) {
  return new Promise((resolve, reject) => {
    const child = spawn('python', ['-I', fileURLToPath(new URL('./app-sql.py', import.meta.url))], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], timeout: 20000,
    });
    const chunks = [];
    let bytes = 0;
    child.on('error', reject);
    child.stdin.on('error', reject);
    child.stdout.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > 4000000) {
        child.kill();
        reject(new Error('App SQL response exceeds the byte limit.'));
      } else chunks.push(chunk);
    });
    child.on('close', code => {
      if (code !== 0) { reject(new Error('The app SQL worker failed or timed out.')); return; }
      try {
        const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (result.error) throw new Error(result.error);
        resolve(result);
      } catch (error) { reject(error); }
    });
    child.stdin.end(JSON.stringify({ table, sql, params, limit, columns, rows }));
  });
}
