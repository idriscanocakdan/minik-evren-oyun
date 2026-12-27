// Oyunu iPhone projesine çevirir. Bulutta kendiliğinden çalışır, elle açman gerekmez.
import { readFileSync as oku, writeFileSync as yaz, copyFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { execSync } from 'node:child_process';
import sharp from 'sharp';

const dur = m => { console.error('\nHATA: ' + m + '\n'); process.exit(1); };
const A = JSON.parse(oku('ayar.json', 'utf8'));
if (!/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){2,}$/.test(A.paketKimligi)) dur('ayar.json içindeki paketKimligi hatalı. Örnek: com.adsoyad.oyunadi');
if (!/^\d+\.\d+\.\d+$/.test(A.surum)) dur('ayar.json içindeki surum 1.0.0 gibi olmalı.');
if (!existsSync('index.html')) dur('index.html bulunamadı. Oyun dosyanı bu klasöre koy.');
if (!existsSync('simge.svg')) dur('simge.svg bulunamadı.');

const G = (A.gizlilikAdresi || '').trim();
if (G && !/^https:\/\/\S+$/.test(G)) dur('gizlilikAdresi https:// ile başlamalı.');

// 1. Oyun: Phaser internetten değil, uygulamanın içinden yüklensin
let h = oku('index.html', 'utf8').replace(/https:\/\/[^"'`\s)]+phaser[^"'`\s)]*\.js/g, 'phaser.min.js');
const dis = [...new Set((h.match(/https?:\/\/[^"'`\s)<]+/g) || []).filter(u => !u.includes('www.w3.org') && !(G && u.startsWith(G))))];
if (dis.length) dur('Oyun hâlâ internetten dosya istiyor:\n' + dis.join('\n'));
rmSync('www', { recursive: true, force: true }); mkdirSync('www');
yaz('www/index.html', h); copyFileSync('node_modules/phaser/dist/phaser.min.js', 'www/phaser.min.js');

// 2. Simge ve açılış ekranı
mkdirSync('assets', { recursive: true });
await sharp('simge.svg', { density: 300 }).resize(1024, 1024).flatten({ background: A.zemin }).png().toFile('assets/icon.png');
await sharp({ create: { width: 2732, height: 2732, channels: 3, background: A.zemin } }).png().toFile('assets/splash.png');
copyFileSync('assets/splash.png', 'assets/splash-dark.png');

// 3. iPhone projesi
yaz('capacitor.config.json', JSON.stringify({ appId: A.paketKimligi, appName: A.oyunAdi, webDir: 'www', ios: { contentInset: 'never', backgroundColor: A.zemin } }, null, 2));
const c = k => execSync(k, { stdio: 'inherit' });
if (!existsSync('ios')) c('npx cap add ios'); else c('npx cap sync ios');
c('npx capacitor-assets generate --ios');

// 4. Yalnız iPhone, yalnız dikey, şifreleme yok, sürüm
const pr = 'ios/App/App.xcodeproj/project.pbxproj';
yaz(pr, oku(pr, 'utf8').replace(/TARGETED_DEVICE_FAMILY = "1,2";/g, 'TARGETED_DEVICE_FAMILY = 1;').replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${A.surum};`));
const pl = 'ios/App/App/Info.plist'; let p = oku(pl, 'utf8');
p = p.replace(/\s*<key>UISupportedInterfaceOrientations(~ipad)?<\/key>\s*<array>[\s\S]*?<\/array>/g, '').replace(/\s*<key>ITSAppUsesNonExemptEncryption<\/key>\s*<(true|false)\/>/g, '').replace(/(<key>CFBundleDevelopmentRegion<\/key>\s*<string>)[^<]*/, '$1tr');
p = p.replace(/<\/dict>\s*<\/plist>\s*$/, '\t<key>UISupportedInterfaceOrientations</key>\n\t<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>\n\t<key>ITSAppUsesNonExemptEncryption</key>\n\t<false/>\n</dict>\n</plist>\n');
yaz(pl, p);
if (!G || !h.includes(G)) console.log('\nUYARI: Oyunun içinde gizlilik bağlantısı yok. TestFlight için sorun değil, incelemeye göndermeden önce ekle.');
console.log('\nHazır: ' + A.oyunAdi + ' ' + A.surum + ' (' + A.paketKimligi + ')\n');
