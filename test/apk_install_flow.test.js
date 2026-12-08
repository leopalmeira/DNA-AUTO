const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const app = require('../server/src/server');

async function main() {
    const originalFetch = global.fetch;
    const manifestUrl = 'https://github.com/leopalmeira/DNA-AUTO/releases/download/apk-latest/dna-auto-release.json';
    const manifest = {
        schema_version: 1,
        source_commit: 'test-commit',
        apps: {
            cliente: { apk_name: 'dna-auto-cliente.apk', package_name: 'br.com.dnaauto.cliente', version: '2.6.0', version_code: 260, mandatory: false, apk_size: 4, sha256: 'a'.repeat(64), certificate_sha256: 'c'.repeat(64) },
            oficina: { apk_name: 'dna-auto-oficina.apk', package_name: 'br.com.dnaauto.oficina', version: '2.6.1', version_code: 261, mandatory: true, apk_size: 4, sha256: 'b'.repeat(64), certificate_sha256: 'd'.repeat(64) }
        }
    };
    const apkBytes = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    global.fetch = (url, options = {}) => {
        if (url === manifestUrl) {
            return Promise.resolve(new Response(JSON.stringify(manifest), { headers: { 'Content-Type': 'application/json' } }));
        }
        if (String(url).includes('/releases/download/apk-latest/dna-auto-')) {
            return Promise.resolve(new Response(apkBytes, { headers: { 'Content-Length': '4' } }));
        }
        return originalFetch(url, options);
    };

    const server = http.createServer(app);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
        const base = 'http://127.0.0.1:' + server.address().port;
        for (const [query, appType, code] of [['', 'cliente', 260], ['?app=oficina', 'oficina', 261]]) {
            const response = await fetch(base + '/api/v1/app/version' + query);
            assert.equal(response.status, 200);
            const body = await response.json();
            assert.equal(body.success, true);
            assert.equal(body.app, appType);
            assert.equal(body.apk_available, true);
            assert.equal(body.version_code, code);
            assert.equal(body.force_update, appType === 'oficina');
            assert.equal(body.apk_url, '/downloads/dna-auto-' + appType + '.apk');
        }

        for (const appType of ['cliente', 'oficina']) {
            const page = await fetch(base + '/' + appType + '/', {
                headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile' }
            });
            assert.equal(page.status, 200);
            const html = await page.text();
            assert.ok(!html.includes('window.location.assign'), 'Não deve iniciar download silencioso no navegador.');
            const native = await fetch(base + '/' + appType, {
                headers: { 'User-Agent': appType === 'cliente' ? 'DNAAutoAPK/2.5.6' : 'DNAOficinaAPK/2.5.8' }
            });
            assert.equal(native.status, 200);
            assert.ok(!(await native.text()).includes('window.location.assign'));
            const apk = await fetch(base + '/downloads/dna-auto-' + appType + '.apk');
            assert.equal(apk.status, 200);
            assert.equal(apk.headers.get('content-type'), 'application/vnd.android.package-archive');
            assert.deepEqual(Buffer.from(await apk.arrayBuffer()), apkBytes);
        }

        const assetLinks = await fetch(base + '/.well-known/assetlinks.json');
        const statements = await assetLinks.json();
        assert.equal(statements.length, 2);
        assert.equal(statements[0].target.package_name, 'br.com.dnaauto.cliente');
        assert.equal(statements[1].target.package_name, 'br.com.dnaauto.oficina');

        for (const file of ['cliente.app/js/components/pwaInstall.js', 'oficina.app/js/components/pwaInstall.js']) {
            const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
            assert.ok(source.includes('checkForUpdates'));
            assert.ok(source.includes('DnaApkInstaller'));
            assert.ok(source.includes('downloadAndInstall'));
            assert.ok(source.includes('sha256: this.apkSha256'));
        }
        const patch = fs.readFileSync(path.join(__dirname, '..', 'scripts/patch-android.js'), 'utf8');
        assert.ok(patch.includes('registerPlugin(DnaApkInstallerPlugin.class)'));
        assert.ok(patch.includes('FileProvider'));
        assert.ok(patch.includes('REQUEST_INSTALL_PACKAGES'));
        const plugin = fs.readFileSync(path.join(__dirname, '..', 'scripts/android/DnaApkInstallerPlugin.java.tpl'), 'utf8');
        assert.ok(plugin.includes('ACTION_MANAGE_UNKNOWN_APP_SOURCES'));
        assert.ok(plugin.includes('DownloadManager'));
        assert.ok(plugin.includes('MessageDigest'));
        const releaseGenerator = fs.readFileSync(path.join(__dirname, '..', 'scripts/generate-apk-release-manifest.js'), 'utf8');
        assert.ok(releaseGenerator.includes('certificate_sha256'));
        console.log('APK install/update flow tests passed for Cliente and Oficina.');
    } finally {
        global.fetch = originalFetch;
        await new Promise(resolve => server.close(resolve));
    }
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
