// 구형 휴대폰 브라우저(iOS 15.3 이하 Safari 등)에서 빠진 함수를 채운다.
// 다른 모듈보다 먼저 실행되도록 main.jsx 맨 위에서 import 한다.

function at(index) {
  const n = Math.trunc(index) || 0;
  const i = n < 0 ? this.length + n : n;
  return i < 0 || i >= this.length ? undefined : this[i];
}

for (const proto of [Array.prototype, String.prototype]) {
  if (!proto.at) Object.defineProperty(proto, 'at', { value: at, writable: true, configurable: true });
}

if (!String.prototype.replaceAll) {
  Object.defineProperty(String.prototype, 'replaceAll', {
    value(search, replacement) {
      if (search instanceof RegExp) return this.replace(search, replacement);
      return this.split(search).join(replacement);
    },
    writable: true,
    configurable: true,
  });
}
