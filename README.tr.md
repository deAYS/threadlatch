# ThreadLatch

Bir kararı hangi mesajın değiştirdiğini görün, öneriyi gözden geçirin ve başka bir ajanda kaldığınız yerden devam edin.

[English](README.md) · [Kurulum](#kaynaktan-kurulum) · [Kullanım kılavuzu](docs/ONBOARDING.md) · [Uyumluluk](docs/evaluations/compatibility.md)

**v0.1 önizleme** · Yerel depolama · MIT · Kaynaktan kurulum

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="site/review-poster.png">
  <img src="site/session.gif" width="1200" alt="SQLite kararını kaynak mesajla karşılaştırıp kaydedin ve yeni oturumda geri çağırın.">
</picture>

*Gerçek CLI verileriyle hazırlanmış örnek ajan diyaloğu.* [Tarayıcı demosunu izle (28 sn)](https://deays.github.io/threadlatch/#example)

## Kaynaktan kurulum

Node.js 22.x (en az 22.12), 24.x veya 26.x ve npm kullanın. Önce CLI'ı derleyin.

```sh
git clone https://github.com/deAYS/threadlatch.git
cd threadlatch
npm ci
npm run build:cli
```

**Hedef npm projenizin dizininde** aşağıdaki yolu klonladığınız dizinin tam yoluyla değiştirin. Ajan olarak `codex`, `claude-code` veya `both` seçebilirsiniz. Kurulum npm dosyalarınıza yerel geliştirme bağımlılığı ekler. Yeniden kurulum için kaynak dizinini saklayın.

```sh
npm install --save-dev --install-links "/path/to/threadlatch"
npx --no-install threadlatch setup --agent both --output human
npx --no-install threadlatch doctor --output human
```

Codex'te `$threadlatch`, Claude Code'da `/threadlatch` ile başlayın. Kısa bir mesajla birlikte “Bu kararı hatırla” deyin. Önerileri inceleyip istediklerinizi onaylayın. Yeni oturumda “Nerede kalmıştık?” diye sorun.

Kurulum mevcut belleği ve ajan talimatlarını korur, `.threadlatch/` kuralını `.gitignore` dosyasına ekler.

## Tarayıcıda deneyin

Kaynak dizininde `npm run dev` çalıştırıp yerel adreste örnek projeyi açın. Kendi konuşmanızdan mesajları seçin, isteği yapay zekâ aracınıza kopyalayın ve JSON yanıtını incelemek için geri yapıştırın.

Tarayıcı ve CLI ayrı depolar kullanır. Projenin tamamını JSON yedeğiyle aktarabilir veya kısa bir Markdown özeti paylaşabilirsiniz. Veriler **şifrelenmeden** saklanır. Yapay zekâ hizmetine gönderdiğiniz içeriği kontrol edin ve özel konuşmaları Git'e eklemeyin.

[Gizlilik](docs/PRIVACY.md) · [Protokol](docs/protocol.md) · [Yol haritası](docs/ROADMAP.md) · [Katkı](CONTRIBUTING.md) · [Güvenlik](SECURITY.md) · [MIT](LICENSE)
