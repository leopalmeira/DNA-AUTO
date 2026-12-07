/**
 * DNA AUTO — identidade e validação local do QR Code de um Beacon BLE.
 *
 * Formato canônico:
 * dnaauto://beacon?v=1&protocol=ibeacon&uuid=<UUID>&major=<0..65535>&minor=<0..65535>&id=<32 hex>
 *
 * O QR identifica a unidade; não é uma credencial secreta. A associação definitiva
 * precisa ser autorizada pelo servidor para o usuário/veículo autenticado.
 */
'use strict';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ID_RE = /^[0-9a-f]{32}$/i;

function parseBeaconQr(input) {
  if (typeof input !== 'string' || input.length > 2048) {
    throw new TypeError('QR Code do Beacon inválido.');
  }

  let url;
  try {
    url = new URL(input.trim());
  } catch (_) {
    throw new TypeError('O QR Code não contém um endereço DNA AUTO válido.');
  }

  if (url.protocol !== 'dnaauto:' || url.hostname !== 'beacon' || url.pathname !== '') {
    throw new TypeError('Este QR Code não pertence a um Beacon DNA AUTO.');
  }

  const params = url.searchParams;
  const version = params.get('v');
  const protocol = params.get('protocol');
  const uuid = (params.get('uuid') || '').toLowerCase();
  const beaconId = (params.get('id') || '').toLowerCase();
  const majorRaw = params.get('major');
  const minorRaw = params.get('minor');

  if (version !== '1') throw new TypeError('Versão de QR Code não suportada.');
  if (protocol !== 'ibeacon') throw new TypeError('Protocolo BLE ainda não suportado.');
  if (!UUID_RE.test(uuid)) throw new TypeError('UUID iBeacon inválido.');
  if (!ID_RE.test(beaconId)) throw new TypeError('Identificador único do Beacon inválido.');

  const parseUInt16 = (value, field) => {
    if (value === null || !/^\d{1,5}$/.test(value)) {
      throw new TypeError(field + ' inválido.');
    }
    const number = Number(value);
    if (!Number.isInteger(number) || number < 0 || number > 65535) {
      throw new TypeError(field + ' fora do intervalo permitido.');
    }
    return number;
  };

  return Object.freeze({
    version: 1,
    protocol: 'ibeacon',
    uuid,
    major: parseUInt16(majorRaw, 'Major'),
    minor: parseUInt16(minorRaw, 'Minor'),
    beaconId
  });
}

function createBeaconQr(beacon) {
  if (!beacon || typeof beacon !== 'object') throw new TypeError('Dados do Beacon ausentes.');
  const normalized = parseBeaconQr(
    'dnaauto://beacon?v=1&protocol=ibeacon' +
    '&uuid=' + encodeURIComponent(beacon.uuid || '') +
    '&major=' + encodeURIComponent(String(beacon.major)) +
    '&minor=' + encodeURIComponent(String(beacon.minor)) +
    '&id=' + encodeURIComponent(beacon.beaconId || '')
  );
  return 'dnaauto://beacon?v=1&protocol=ibeacon' +
    '&uuid=' + normalized.uuid +
    '&major=' + normalized.major +
    '&minor=' + normalized.minor +
    '&id=' + normalized.beaconId;
}

module.exports = { parseBeaconQr, createBeaconQr };
