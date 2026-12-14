# Her masa için PDF'teki sisteme uygun QR kod üretir (qr_kod_etiketi = HASH).
# Kurulum (bir kere):  pip install "qrcode[pil]"
# Çalıştırma:          python masa_qr_uret.py
#
# NOT: Gerçek sistemde hash'i backend üretir ve MASALAR.qr_kod_etiketi alanına yazar.
# Bu script tasarımdaki etiketlerle aynı örnek hash'i üretir; backend farklı yöntem
# kullanıyorsa sadece hash_uret() fonksiyonunu ona göre değiştir.
import csv, hashlib
import qrcode

SALON = "A1"                       # A Blok 1. Kat Etüt Salonu
SIRALAR = ["A", "B"]               # masa sıraları (A-01, A-02 ... B-04)
MASA_SAYISI = 4                    # her sırada kaç masa var

def hash_uret(salon, masa):
    ham = hashlib.sha256(f"PENTABYTE|{salon}|{masa}".encode()).hexdigest()
    return "YE-" + ham[:12].upper()

with open("masa_qr_kodlari.csv", "w", newline="", encoding="utf-8") as f:
    yazici = csv.writer(f)
    yazici.writerow(["salon", "masa_kodu", "qr_kod_etiketi"])
    for sira in SIRALAR:
        for no in range(1, MASA_SAYISI + 1):
            masa = f"{sira}-{no:02d}"              # A-01, A-02, ...
            kod = hash_uret(SALON, masa)           # QR'ın içine yazılan değer
            qrcode.make(kod).save(f"QR-{SALON}-{masa}.png")
            yazici.writerow([SALON, masa, kod])
            print("hazır:", masa, "->", kod)
