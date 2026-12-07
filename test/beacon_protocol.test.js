const test = require('node:test');
const assert = require('node:assert/strict');
const { parseBeaconQr, createBeaconQr } = require('../scripts/dna-beacon-protocol');

const sample = {
  uuid: '123e4567-e89b-42d3-a456-426614174000',
  major: 120,
  minor: 7,
  beaconId: '0123456789abcdef0123456789abcdef'
};

test('cria e interpreta QR DNA AUTO iBeacon', () => {
  const qr = createBeaconQr(sample);
  assert.deepEqual(parseBeaconQr(qr), {
    version: 1, protocol: 'ibeacon', ...sample
  });
});

test('normaliza UUID e identificador para minúsculas', () => {
  const qr = createBeaconQr({ ...sample, uuid: sample.uuid.toUpperCase(), beaconId: sample.beaconId.toUpperCase() });
  assert.equal(parseBeaconQr(qr).uuid, sample.uuid);
});

test('rejeita QR de outro esquema ou protocolo', () => {
  assert.throws(() => parseBeaconQr('https://example.com/beacon'), /DNA AUTO/);
  assert.throws(() => parseBeaconQr('dnaauto://beacon?v=1&protocol=eddystone'), /não suportado/);
});

test('rejeita UUID, ID, Major e Minor inválidos', () => {
  assert.throws(() => createBeaconQr({ ...sample, uuid: 'invalid' }), /UUID/);
  assert.throws(() => createBeaconQr({ ...sample, beaconId: 'abc' }), /identificador/);
  assert.throws(() => createBeaconQr({ ...sample, major: 65536 }), /Major/);
  assert.throws(() => createBeaconQr({ ...sample, minor: -1 }), /Minor/);
});
