// Phaser giả: chỉ để nạp được mã nguồn game trong Node. `class X extends Phaser.Scene` và Phaser.A.B.C đều chạy.
const stub = () => new Proxy(class {}, { get: (t, k) => (k === 'prototype' || typeof k === 'symbol' ? t[k] : stub()) });
export default stub();
