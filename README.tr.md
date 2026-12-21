# ThreadLatch

Bir kararı hangi mesajın değiştirdiğini görün, öneriyi gözden geçirin ve başka bir ajanda kaldığınız yerden devam edin.

[English](README.md) · [Kurulum](#kaynaktan-kurulum) · [Kullanım kılavuzu](docs/ONBOARDING.md) · [Uyumluluk](docs/evaluations/compatibility.md)

**v0.1 önizleme** · Yerel depolama · MIT · Kaynaktan kurulum

> “Prototipte SQLite kullanalım.”
>
> “İleride bulut senkronizasyonu ekleyebilir miyiz?”

SQLite bir karar, senkronizasyon ise açık bir soru olarak kalır. Veritabanını değiştirirseniz eski karar geçmişte saklanır. Kaydetmeden önce önerileri kaynak mesajlarla karşılaştırabilirsiniz.

![ThreadLatch değişiklik inceleme ekranı](docs/evaluations/assets/2026-11-07/2026-11-07-tr-1280-review.png)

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
