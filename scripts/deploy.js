import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ES Module dosya yolu ayarları
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log("🚀 Deploy işlemi başlatılıyor...");

try {
    // 1. SUI CLI Komutunu Çalıştır ve JSON çıktısı al
    const output = execSync(
        'sui client publish --gas-budget 100000000 --skip-fetch-latest-git-deps --json',
        { encoding: 'utf-8' }
    );

    const result = JSON.parse(output);
    console.log("✅ Smart Contract başarıyla yüklendi.");

    // 2. ID'leri JSON içinden bul
    let packageId = "";
    let marketplaceId = "";

    // Object Changes listesini tara
    if (result.objectChanges) {
        result.objectChanges.forEach((change) => {
            // Package ID'yi bul (type: published)
            if (change.type === 'published') {
                packageId = change.packageId;
            }
            // Marketplace ID'yi bul (type: created ve objectType bizim Marketplace struct'ı ise)
            if (change.type === 'created' && change.objectType.includes('::badge::Marketplace')) {
                marketplaceId = change.objectId;
            }
        });
    }

    if (!packageId || !marketplaceId) {
        throw new Error("❌ ID'ler bulunamadı! Lütfen çıktıyı kontrol edin.");
    }

    console.log(`📦 Package ID: ${packageId}`);
    console.log(`🛒 Marketplace ID: ${marketplaceId}`);

    // 3. Bu ID'leri src/constants.ts dosyasına yaz
    const content = `// BU DOSYA OTOMATİK OLUŞTURULMUŞTUR. ELLE DEĞİŞTİRMEYİN.
export const PACKAGE_ID = "${packageId}";
export const MARKETPLACE_ID = "${marketplaceId}";
`;

    const targetPath = path.join(__dirname, '..', 'src', 'constants.ts');
    fs.writeFileSync(targetPath, content);

    console.log(`🎉 Dosya güncellendi: ${targetPath}`);
    console.log("👉 Artık 'npm run dev' diyerek projeyi çalıştırabilirsin!");

} catch (error) {
    console.error("💥 Bir hata oluştu:", error.message);
    // Hata detayını görmek için: console.error(error.stdout);
}