// 입장 비밀번호 설정: npm run set-password -- "새비밀번호"
// 비밀번호 자체는 저장하지 않고, 무작위 솔트와 SHA-256 해시만 gate.config.js에 쓴다.
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const password = process.argv[2];
if (!password) {
  console.error('사용법: npm run set-password -- "새비밀번호"');
  process.exit(1);
}
const salt = randomBytes(16).toString('hex');
const hash = createHash('sha256').update(salt + password).digest('hex');
const file = new URL('../src/gate.config.js', import.meta.url);
writeFileSync(file, `// npm run set-password 로 생성됨. 직접 고치지 마세요.
export const PASSWORD_SALT = '${salt}';
export const PASSWORD_HASH = '${hash}';
`);
console.log('비밀번호를 바꿨습니다. 배포하려면 npm run build:pages 후 커밋·푸시하세요.');
