# Forma

Forma, dikdörtgen tabanlı sac parçalar için Türkçe çalışan bir tasarım ve üretim ön hazırlık uygulamasıdır. React arayüzü ve Three.js görünümü aynı parametrik modeli kullanır. Dosya çıktıları için ücretli API veya hesap gerekmez.

## GitHub Pages

Kaynak kodu `main` dalındadır. GitHub Pages için derlenmiş dosyalar `gh-pages` dalının kökündedir. [Pages ayarlarında](https://github.com/Cantsn/stainless3d/settings/pages) **Deploy from a branch → gh-pages → / (root) → Save** seçin. Özel depoda GitHub Pages için bunu destekleyen bir GitHub planı gerekir. Yayın adresi etkinleştirmeden sonra `https://cantsn.github.io/stainless3d/` olur.

Üretim derlemesi statiktir. Görsel ve parça parametreleri tarayıcıda kalır. PDF, DXF, DWG, SVG, STL, JSON ve ZIP çıktıları tarayıcıda hazırlanır. DWG gerektiğinde bir Web Worker içinde GNU LibreDWG 0.14 WebAssembly komutu çalışır. İlgili [kaynak arşivi](public/dwg/libredwg-0.14.tar.xz), [lisans](public/dwg/COPYING.txt) ve [derleme tarifi](public/dwg/README.txt) dağıtıma dahildir.

## Kurulum

Node.js 24 ve npm ile proje dizininde çalıştırın.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 3000 --strictPort
```

Yerel önizleme adresi `http://127.0.0.1:3000`. Başka bir statik sunucuda da `dist` klasörünün içeriği tek başına yeterlidir. Kaynak değişikliklerinden sonra yayın için yeniden derleyip `dist` içeriğini, gizli `.nojekyll` dahil, `gh-pages` dalının köküne aktarın.

Geliştirme sırasında `npm run dev` Node.js üzerindeki yerel DWG API'sini kullanır. Linux üzerinde isteğe bağlı `npm run setup:dwg` ile GNU LibreDWG 0.14 dxf2dwg (DWG 2004) derlenebilir. Bu araç yoksa geliştirme sunucusu acadrust.js DWG 2007 yazıcısını kullanır. Bu yedek yazıcıyla LibreDWG önizleme verisi için uyarı verebilir. GitHub Pages sürümü ve `npm run build` her zaman tarayıcıda çalışan DWG 2004 yazıcısını kullanır.

Kayıtlar tarayıcının yerel deposunda saklanır. Referans görsel bellekte tutulur ve oturum yenilendiğinde silinir. Cihazlar arasında taşımak için JSON dosyasını indirip **Projelerim → JSON aç** ile yükleyin.

## İlk parçayı oluşturma

1. Örnek tepsi 320 × 220 × 25 mm dış ölçü, 1,5 mm paslanmaz 304 sac, 2 mm iç yarıçap ve 0,42 K faktörüyle açılır. Bunlar başlangıç varsayımlarıdır.
2. **Görsel** sekmesinde PNG, JPG veya WEBP yükleyin. Sınır tahmini, düz arka planlı görüntülerde daha iyi çalışır. Dört noktayı düzeltip bilinen genişliği girin. Görsel oranını yalnızca üstten çekimlerde kullanın. Perspektifli görsellerde derinliği elle girin. Malzemeyi, kalınlığı, yüksekliği ve bükülen kenarları ayrıca belirleyin.
3. **Metin** sekmesinde örneğin “400 × 260 × 30 mm, 2 mm alüminyum tepsi, iç yarıçap 3 mm” yazın. Tanınan değerleri kontrol edin. Kurallı ayrıştırıcı yalnızca eşleşen parametreleri değiştirir.
4. **Çizim** sekmesinde 10 mm kareli alanda dikdörtgen çizin ve bükülecek kenarları seçin. Son ölçüler sol panelde değiştirilebilir. Enter veya alan dışına tıklama değişikliği uygular.
5. **Gelişmiş ayarlar** altında bükümleri açıp kapatın. Düz levha, L ve U profiller, kısmi kenarlı veya dört kenarlı tepsiler oluşturabilirsiniz. Dört simetrik montaj deliği için çap ve her iki taban kenarından merkez mesafesi girin. Sıfır çap delikleri kapatır.
6. 3B modeli sürükleyerek döndürün. Tekerlekle yakınlaştırın, Shift ile sürükleyerek kaydırın. Küp yüzleri görünüş seçer. Çift tıklama başlangıç görünümüne döner. Ctrl+Z ve Ctrl+Shift+Z değişiklikleri geri alır ve yineler.
7. **Dışa Aktar** altında 1–100 adet için sütun sayısı ve boşluk belirleyin. Dikdörtgen dizilim yapılır. Stok levhaya sığma veya fire optimizasyonu yapılmaz.

## Çıktılar ve imalat sınırları

| Biçim | İçerik |
| --- | --- |
| PDF | Üç sayfalık ön tasarım raporu, izdüşümler, tek parça açınımı, büküm merkezleri ve çoğaltma planı |
| DXF, DWG | 1:1, mm, kapalı CUT polilini, varsa delik çemberleri ve isteğe bağlı BEND_UP çizgileri |
| SVG | Gerçek mm biriminde düz yerleşim, ayrı kontur ve büküm grupları |
| STL | Tek parçanın katlanmış kapalı ağı, birim mm olarak içe aktarılmalı |
| JSON | Yeniden düzenlenebilir proje parametreleri |
| ZIP | Altı çıktı ve atölye notu |

**Yalnızca CUT katmanını kesin.** BEND_UP çizgileri büküm merkezleridir. İsterseniz dosyada bu katmanı kapatın. Büküm açısı düz sacdan yukarı dönüşü ifade eder ve 30°–90° aralığındadır. Etkin kenarlar aynı açı, yarıçap ve yüksekliği kullanır. Taban ve flanşların birleştiği köşeler açıktır. Her flanşın serbest uçları, düz boy ve kenar uzunluğu ile sınırlı eşit kenarlı pah alabilir.

Büküm payı, radyan cinsinden dönüş açısının `(iç yarıçap + K × sac kalınlığı)` ile çarpımıdır. Açınım, düz taban ile her etkin kenarın düz boyunu ve yay payını birleştirir. Kütle, delikler ve pahlar çıkarıldıktan sonraki net açınım alanı, kalınlık ve nominal malzeme yoğunluğundan hesaplanır.

Bu sürüm genel amaçlı katı modelleme, otomatik fotoğraf rekonstrüksiyonu veya CNC kodu üretimi yapmaz. Kesim telafisi, tolerans, geri esneme, kalıp açıklığı, minimum flanş, takım çarpışması ve büküm sırası atölyede doğrulanmalıdır. Kesime geçmeden önce ölçüleri, katmanları, test bükümünü ve ilk parçayı kontrol edin.

## Testler

- `npm test` hesaplar, delikler, 16 kenar kombinasyonu, ağ kapanışı, Türkçe girdiler, DXF ve DWG geri okumasını sınar.
- `npm run test:browser` çalışır durumdaki önizlemeyi ve Chromium'u kullanır. Örneğin `FORMA_URL=http://127.0.0.1:3000 CHROMIUM=/usr/bin/chromium npm run test:browser`. Tarayıcı testleri yeni bir profil açar. Statik dağıtımda `FORMA_STATIC=1` ayrıca uygulama alt dizinindeki logo, yazı tipleri, DWG komutu ve sunucusuz ZIP akışını sınar.

Noto Sans lisansı public/fonts altındadır. Bağımsız GNU LibreDWG aracı GPL-3.0 veya sonraki sürüm, acadrust.js MIT ve temel acadrust kitaplığı MPL-2.0 lisanslıdır. WebAssembly programı ve ona karşılık gelen kaynak arşivi public/dwg altındadır.
